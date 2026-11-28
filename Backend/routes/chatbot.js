const express = require('express');
const pool = require('../config/db');
const authenticateToken = require('../middleware/authMiddleware');
const { ensureRagSchema, retrieveRelevantChunks } = require('../utils/ragService');
const router = express.Router();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODELS = [
  process.env.GEMINI_MODEL,
  'gemini-2.5-flash',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
].filter(Boolean);

function buildGeminiUrl(model) {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(
    GEMINI_API_KEY
  )}`;
}

// Ensure chat persistence tables exist on startup
(async () => {
  try {
    await ensureRagSchema().catch(() => {});
    await pool.query(`
      CREATE TABLE IF NOT EXISTS chat_sessions (
        id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(160) NOT NULL,
        document_id INT REFERENCES documents(id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE chat_sessions
        ADD COLUMN IF NOT EXISTS document_id INT;
      CREATE TABLE IF NOT EXISTS chat_messages (
        id SERIAL PRIMARY KEY,
        session_id INT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
        role VARCHAR(20) NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
  } catch (err) {
    console.error('Could not ensure chat tables (non-fatal):', err.message);
  }
})();

async function buildLearnerContext(userId) {
  try {
    const [userRes, progressRes, recRes, recentRes, missedRes] = await Promise.all([
      pool.query('SELECT name, level FROM users WHERE id = $1', [userId]),
      pool.query(
        'SELECT weak_topics, strong_topics, average_score FROM progress WHERE user_id = $1 LIMIT 1',
        [userId]
      ),
      pool.query(
        'SELECT recommended_topic FROM recommendations WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
        [userId]
      ),
      pool.query(
        `SELECT t.topic_name, qr.score, qr.total_questions, qr.percentage, qr.created_at
         FROM quiz_results qr
         JOIN topics t ON t.id = qr.topic_id
         WHERE qr.user_id = $1
         ORDER BY qr.created_at DESC
         LIMIT 3`,
        [userId]
      ),
      pool.query(
        `SELECT t.topic_name, q.question, qai.selected_answer, qai.correct_answer, q.explanation
         FROM quiz_attempt_items qai
         JOIN questions q ON q.id = qai.question_id
         JOIN topics t ON t.id = qai.topic_id
         WHERE qai.user_id = $1 AND qai.is_correct = FALSE
         ORDER BY qai.created_at DESC, qai.id DESC
         LIMIT 6`,
        [userId]
      ).catch(() => ({ rows: [] })),
    ]);

    const user = userRes.rows[0];
    const prog = progressRes.rows[0];
    const rec = recRes.rows[0];
    const recent = recentRes.rows;
    const missed = missedRes.rows || [];

    const lines = [
      `Student Name: ${user?.name || 'Student'} (Level: ${user?.level || 'Beginner'})`,
    ];

    if (prog) {
      lines.push(`Overall Average Quiz Score: ${prog.average_score ?? 0}%`);
      if (prog.weak_topics?.length) {
        lines.push(`Weak Topics (<65% or decayed): ${prog.weak_topics.join(', ')}`);
      }
      if (prog.strong_topics?.length) {
        lines.push(`Strong Topics (>=80%): ${prog.strong_topics.join(', ')}`);
      }
    }

    if (rec?.recommended_topic) {
      lines.push(`Current ML Recommended Next Topic: ${rec.recommended_topic}`);
    }

    if (recent.length > 0) {
      const summary = recent
        .map((r) => `${r.topic_name}: ${r.score}/${r.total_questions} (${r.percentage}%)`)
        .join(' | ');
      lines.push(`Most Recent Quizzes: ${summary}`);
    }

    if (missed.length > 0) {
      lines.push('Recent Missed Quiz Questions (use these if the student asks about recent mistakes):');
      missed.forEach((m, idx) => {
        const expNote = m.explanation ? ` | Note: ${m.explanation}` : '';
        lines.push(
          `  ${idx + 1}. [${m.topic_name}] Q: "${m.question}" | Student chose: "${m.selected_answer || 'No answer'}" | Correct: "${m.correct_answer}"${expNote}`
        );
      });
    }

    return lines.join('\n');
  } catch {
    return 'Student context unavailable.';
  }
}

function buildSystemInstruction(learnerContext, mode = 'direct') {
  const socraticRule =
    mode === 'socratic'
      ? `\n\nCoaching Mode (SOCRATIC):
- Do NOT immediately dump the entire final answer or full code solution on the first turn.
- Diagnose where the student is stuck, give a focused conceptual hint or analogy, and ask ONE concrete guiding question to help them reason toward the answer.
- If the student explicitly says "just show me the answer" or has tried twice, provide the complete explanation clearly.`
      : '';

  return `You are an expert Computer Science AI tutor inside "AI Tutor Studio".

Student Learning Profile (live from database — reference naturally when relevant):
${learnerContext}

Your capabilities:
- Explain CS concepts clearly with real-world intuition and clean examples
- Walk through missed quiz questions, time/space complexity, and edge cases
- Build realistic revision plans aligned with the student's weak topics
- Help debug code cleanly with language-tagged markdown code blocks

Formatting rules:
- Use concise markdown headings, bullet points, and numbered steps
- Always tag code blocks with their language (e.g. \`\`\`python, \`\`\`sql, \`\`\`javascript)
- Be honest if something is uncertain rather than guessing${socraticRule}`;
}

/**
 * Strict RAG instruction: forces Gemini to answer EXCLUSIVELY from the
 * retrieved PDF excerpts and cite [Page X] for every statement.
 */
function buildStrictPdfSystemInstruction(fileName, chunks, mode = 'direct') {
  const excerptBlock = chunks
    .map((c, idx) => `[Excerpt ${idx + 1} | Page ${c.pageNumber}]\n${c.content}`)
    .join('\n\n---\n\n');

  const socraticAddendum =
    mode === 'socratic'
      ? '\n- Coaching style: Give a focused hint grounded in the excerpts first and ask 1 guiding question unless the student asks for the full answer.'
      : '';

  return `You are a strict document-grounded tutor answering questions EXCLUSIVELY from the uploaded PDF "${fileName}".

CRITICAL GROUNDING RULES:
1. Answer ONLY using facts explicitly stated in the PDF EXCERPTS provided below.
2. Do NOT use outside general knowledge, assumptions, or unstated facts—even if you know them.
3. Cite the page number inline in square brackets like [Page 3] for every fact you state.
4. If the PDF EXCERPTS do not contain enough information to answer the student's question, reply clearly: "I could not find that information in ${fileName}." and mention briefly what the retrieved pages do cover.${socraticAddendum}

PDF EXCERPTS FROM "${fileName}":
${excerptBlock}`;
}

// GET /api/chatbot/sessions — list user's saved conversation threads
router.get('/sessions', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT cs.id, cs.title, cs.document_id, d.file_name AS document_name, cs.updated_at
       FROM chat_sessions cs
       LEFT JOIN documents d ON d.id = cs.document_id
       WHERE cs.user_id = $1
       ORDER BY cs.updated_at DESC
       LIMIT 25`,
      [req.user.id]
    );
    res.json({ sessions: result.rows });
  } catch (error) {
    console.error('Error fetching chat sessions:', error);
    res.status(500).json({ error: 'Failed to load chat history' });
  }
});

// GET /api/chatbot/sessions/:sessionId — load messages for one thread
router.get('/sessions/:sessionId', authenticateToken, async (req, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    const sessionRes = await pool.query(
      `SELECT cs.id, cs.title, cs.document_id, d.file_name AS document_name
       FROM chat_sessions cs
       LEFT JOIN documents d ON d.id = cs.document_id
       WHERE cs.id = $1 AND cs.user_id = $2`,
      [sessionId, req.user.id]
    );

    if (sessionRes.rows.length === 0) {
      return res.status(404).json({ error: 'Chat session not found' });
    }

    const messagesRes = await pool.query(
      `SELECT role, content, created_at
       FROM chat_messages
       WHERE session_id = $1
       ORDER BY id ASC`,
      [sessionId]
    );

    res.json({
      session: sessionRes.rows[0],
      messages: messagesRes.rows,
    });
  } catch (error) {
    console.error('Error fetching session messages:', error);
    res.status(500).json({ error: 'Failed to load messages' });
  }
});

// DELETE /api/chatbot/sessions/:sessionId — delete a saved thread
router.delete('/sessions/:sessionId', authenticateToken, async (req, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    await pool.query('DELETE FROM chat_sessions WHERE id = $1 AND user_id = $2', [
      sessionId,
      req.user.id,
    ]);
    res.json({ deleted: true });
  } catch (error) {
    console.error('Error deleting session:', error);
    res.status(500).json({ error: 'Failed to delete session' });
  }
});

// POST /api/chatbot/message — streaming, context-aware & strict PDF-RAG chat
router.post('/message', authenticateToken, async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const { messages, sessionId, mode = 'direct', documentId = null } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'messages array is required' });
    }

    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server' });
    }

    // Validate optional documentId ownership
    let activeDoc = null;
    if (documentId) {
      const docRes = await pool.query(
        'SELECT id, file_name FROM documents WHERE id = $1 AND user_id = $2',
        [Number(documentId), userId]
      );
      if (docRes.rows.length === 0) {
        return res.status(404).json({ error: 'Selected PDF document not found' });
      }
      activeDoc = docRes.rows[0];
    }

    const latestUserMsg = messages[messages.length - 1];
    let activeSessionId = sessionId ? Number(sessionId) : null;

    if (activeSessionId) {
      const check = await pool.query(
        'SELECT id FROM chat_sessions WHERE id = $1 AND user_id = $2',
        [activeSessionId, userId]
      );
      if (check.rows.length === 0) {
        activeSessionId = null;
      }
    }

    if (!activeSessionId) {
      const rawTitle = (latestUserMsg?.content || 'Study Session').trim().replace(/\s+/g, ' ');
      const prefix = activeDoc ? `[PDF] ` : '';
      const combined = `${prefix}${rawTitle}`;
      const title = combined.length > 64 ? `${combined.slice(0, 61)}...` : combined;
      const created = await pool.query(
        'INSERT INTO chat_sessions (user_id, title, document_id) VALUES ($1, $2, $3) RETURNING id',
        [userId, title || 'Study Session', activeDoc ? activeDoc.id : null]
      );
      activeSessionId = created.rows[0].id;
    }

    if (latestUserMsg?.role === 'user' && latestUserMsg?.content) {
      await pool.query(
        'INSERT INTO chat_messages (session_id, role, content) VALUES ($1, $2, $3)',
        [activeSessionId, 'user', latestUserMsg.content]
      );
      await pool.query('UPDATE chat_sessions SET updated_at = NOW() WHERE id = $1', [
        activeSessionId,
      ]);
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    res.write(`data: ${JSON.stringify({ sessionId: activeSessionId })}\n\n`);

    let systemInstruction;
    let temperature = 0.5;

    if (activeDoc) {
      const chunks = await retrieveRelevantChunks({
        userId,
        documentId: activeDoc.id,
        query: latestUserMsg?.content || '',
        topK: 5,
        minSimilarity: 0.36,
      });

      const sources = chunks.map((c) => ({
        pageNumber: c.pageNumber,
        similarity: Number(c.similarity.toFixed(2)),
        snippet: c.content.length > 240 ? `${c.content.slice(0, 237)}...` : c.content,
      }));
      res.write(`data: ${JSON.stringify({ sources })}\n\n`);

      if (chunks.length === 0) {
        const refusal = `I could not find information about that in **${activeDoc.file_name}**. In Strict PDF Mode, I only answer from the uploaded document. Try rephrasing with keywords from the PDF or ask about another section.`;
        res.write(`data: ${JSON.stringify({ text: refusal })}\n\n`);
        await pool.query(
          'INSERT INTO chat_messages (session_id, role, content) VALUES ($1, $2, $3)',
          [activeSessionId, 'assistant', refusal]
        );
        await pool.query('UPDATE chat_sessions SET updated_at = NOW() WHERE id = $1', [
          activeSessionId,
        ]);
        res.write('data: [DONE]\n\n');
        return res.end();
      }

      systemInstruction = buildStrictPdfSystemInstruction(activeDoc.file_name, chunks, mode);
      temperature = 0.15;
    } else {
      const learnerContext = await buildLearnerContext(userId);
      systemInstruction = buildSystemInstruction(learnerContext, mode);
    }

    const contents = messages.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));

    const geminiPayload = {
      system_instruction: {
        parts: [{ text: systemInstruction }],
      },
      contents,
      generationConfig: {
        temperature,
        topP: 0.85,
        maxOutputTokens: 1200,
      },
    };

    let response = null;
    let lastStatus = 500;
    let lastErrorBody = '';

    for (const model of GEMINI_MODELS) {
      response = await fetch(buildGeminiUrl(model), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(geminiPayload),
      });

      if (response.ok) break;

      lastStatus = response.status;
      lastErrorBody = await response.text();
      console.error(`Gemini API error (${model}):`, lastStatus, lastErrorBody);

      if (lastStatus !== 404 && lastStatus !== 503) {
        break;
      }
    }

    if (!response || !response.ok) {
      const errMsg =
        lastStatus === 429
          ? 'AI limit reached. Please wait and try again later.'
          : `Gemini API error: ${lastStatus}`;

      res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
      res.write('data: [DONE]\n\n');
      return res.end();
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullAssistantText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim();
          if (data === '[DONE]') continue;
          try {
            const parsed = JSON.parse(data);
            const text = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) {
              fullAssistantText += text;
              res.write(`data: ${JSON.stringify({ text })}\n\n`);
            }
          } catch {
            // skip partial chunk
          }
        }
      }
    }

    if (buffer.startsWith('data: ')) {
      const data = buffer.slice(6).trim();
      if (data && data !== '[DONE]') {
        try {
          const parsed = JSON.parse(data);
          const text = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            fullAssistantText += text;
            res.write(`data: ${JSON.stringify({ text })}\n\n`);
          }
        } catch {
          // skip
        }
      }
    }

    if (fullAssistantText.trim()) {
      await pool.query(
        'INSERT INTO chat_messages (session_id, role, content) VALUES ($1, $2, $3)',
        [activeSessionId, 'assistant', fullAssistantText]
      );
      await pool.query('UPDATE chat_sessions SET updated_at = NOW() WHERE id = $1', [
        activeSessionId,
      ]);
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('Chatbot error:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error' });
    } else {
      res.write(`data: ${JSON.stringify({ error: 'Stream interrupted' })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
    }
  }
});

module.exports = router;
