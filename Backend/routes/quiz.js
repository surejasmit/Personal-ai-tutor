const crypto = require('crypto');
const express = require('express');
const pool = require('../config/db');
const authenticateToken = require('../middleware/authMiddleware');
const { sendQuizCompletedEmail } = require('../utils/emailService');
const { updateMasteryAndRecommendation } = require('../utils/masteryEngine');
const {
  fetchLiveQuestionsForTopic,
  resolveSubjectConfig,
} = require('../utils/liveQuizService');
const router = express.Router();

// Ensure per-question attempt tracking & live quiz session tables exist on startup
(async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS quiz_attempt_items (
        id SERIAL PRIMARY KEY,
        quiz_result_id INT NOT NULL REFERENCES quiz_results(id) ON DELETE CASCADE,
        user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        topic_id INT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
        question_id INT REFERENCES questions(id) ON DELETE CASCADE,
        question_text TEXT,
        selected_answer TEXT,
        correct_answer TEXT,
        is_correct BOOLEAN NOT NULL DEFAULT FALSE,
        explanation TEXT,
        source VARCHAR(40) DEFAULT 'local',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE quiz_attempt_items
        ALTER COLUMN question_id DROP NOT NULL;
      ALTER TABLE quiz_attempt_items
        ADD COLUMN IF NOT EXISTS question_text TEXT,
        ADD COLUMN IF NOT EXISTS explanation TEXT,
        ADD COLUMN IF NOT EXISTS source VARCHAR(40) DEFAULT 'local';
      CREATE INDEX IF NOT EXISTS idx_quiz_attempt_items_user_created
        ON quiz_attempt_items (user_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS live_quiz_sessions (
        id VARCHAR(64) PRIMARY KEY,
        topic_id INT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
        source VARCHAR(60) NOT NULL DEFAULT 'quizapi',
        questions_json JSONB NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
  } catch (err) {
    console.error('Could not ensure quiz tables (non-fatal):', err.message);
  }
})();

router.get('/topics', async (req, res) => {
  try {
    const topicsQuery = await pool.query(`
      SELECT
        t.id,
        t.topic_name,
        t.description,
        COUNT(q.id) AS question_count
      FROM topics t
      LEFT JOIN questions q ON t.id = q.topic_id
      GROUP BY t.id, t.topic_name, t.description
      ORDER BY t.topic_name
    `);

    const topics = topicsQuery.rows.map((topic) => {
      const cfg = resolveSubjectConfig(topic.topic_name);
      return {
        ...topic,
        live_enabled: true,
        live_subject_label: cfg.label,
        live_provider: 'QuizAPI + OpenTDB',
      };
    });

    res.json({ topics });
  } catch (error) {
    console.error('Error fetching topics:', error);
    res.status(500).json({ error: 'Failed to fetch topics' });
  }
});

router.get('/start/:topicId', async (req, res) => {
  try {
    const { topicId } = req.params;
    const requestedAmount = Math.min(Math.max(parseInt(req.query.amount, 10) || 8, 5), 15);
    const difficulty = String(req.query.difficulty || 'all').toLowerCase();
    const source = String(req.query.source || 'live').toLowerCase();

    const topicQuery = await pool.query(
      'SELECT topic_name FROM topics WHERE id = $1',
      [topicId]
    );

    if (topicQuery.rows.length === 0) {
      return res.status(404).json({ error: 'Topic not found' });
    }

    const topicName = topicQuery.rows[0].topic_name;
    let sessionQuestions = [];
    let resolvedSource = 'local';
    let providerLabel = 'Local CS Question Bank';

    if (source !== 'local') {
      const liveResult = await fetchLiveQuestionsForTopic({
        topicName,
        amount: requestedAmount,
        difficulty,
        source,
      });

      if (liveResult.questions.length > 0) {
        resolvedSource = liveResult.source;
        providerLabel = liveResult.providerLabel;
        sessionQuestions = liveResult.questions.map((q, idx) => ({
          question_id: `live_${idx + 1}`,
          local_question_id: null,
          question: q.question,
          option_a: q.option_a,
          option_b: q.option_b,
          option_c: q.option_c,
          option_d: q.option_d,
          correct_answer: q.correct_answer,
          explanation: q.explanation,
          difficulty: q.difficulty,
          category: q.category,
          tags: q.tags,
          source: q.source,
        }));
      }
    }

    // Fallback or top-up from local DB if external API returned fewer than requested
    if (sessionQuestions.length < requestedAmount) {
      const remaining = requestedAmount - sessionQuestions.length;
      const localQuery = await pool.query(
        `SELECT
           id,
           question,
           option_a,
           option_b,
           option_c,
           option_d,
           correct_answer,
           explanation,
           difficulty
         FROM questions
         WHERE topic_id = $1
         ORDER BY RANDOM()
         LIMIT $2`,
        [topicId, remaining]
      );

      localQuery.rows.forEach((row) => {
        sessionQuestions.push({
          question_id: sessionQuestions.length === 0 && source === 'local' ? row.id : `db_${row.id}`,
          local_question_id: row.id,
          question: row.question,
          option_a: row.option_a,
          option_b: row.option_b,
          option_c: row.option_c,
          option_d: row.option_d,
          correct_answer: row.correct_answer,
          explanation: row.explanation,
          difficulty: row.difficulty || 'medium',
          category: topicName,
          tags: [],
          source: 'local',
        });
      });
    }

    if (sessionQuestions.length === 0) {
      return res.status(400).json({ error: 'No questions available for this topic right now' });
    }

    const quizSessionId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO live_quiz_sessions (id, topic_id, source, questions_json)
       VALUES ($1, $2, $3, $4)`,
      [quizSessionId, parseInt(topicId, 10), resolvedSource, JSON.stringify(sessionQuestions)]
    );

    // Periodically clean up old sessions without blocking response
    pool
      .query("DELETE FROM live_quiz_sessions WHERE created_at < NOW() - INTERVAL '24 hours'")
      .catch(() => {});

    const clientQuestions = sessionQuestions.map((q) => ({
      question_id: q.question_id,
      question: q.question,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      difficulty: q.difficulty,
      category: q.category,
      tags: q.tags,
      source: q.source,
    }));

    res.json({
      topicId: parseInt(topicId, 10),
      topicName,
      quizSessionId,
      source: resolvedSource,
      providerLabel,
      difficulty,
      questions: clientQuestions,
    });
  } catch (error) {
    console.error('Error fetching quiz questions:', error);
    res.status(500).json({ error: 'Failed to fetch quiz questions' });
  }
});

router.post('/submit', authenticateToken, async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const { topicId, quizSessionId, answers, timeTaken } = req.body;

    if (!userId || !topicId || !Array.isArray(answers) || answers.length === 0 || timeTaken === undefined) {
      return res.status(400).json({ error: 'Invalid request data' });
    }

    const correctAnswersMap = {};

    if (quizSessionId) {
      const sessionRes = await pool.query(
        'SELECT questions_json FROM live_quiz_sessions WHERE id = $1 AND topic_id = $2',
        [String(quizSessionId), Number(topicId)]
      );
      const storedQuestions = sessionRes.rows[0]?.questions_json;
      if (Array.isArray(storedQuestions)) {
        storedQuestions.forEach((q) => {
          correctAnswersMap[String(q.question_id)] = q;
        });
      }
    }

    // Fallback to local questions table for non-session / legacy submissions
    if (Object.keys(correctAnswersMap).length === 0) {
      const numericIds = answers
        .map((a) => Number(a.questionId))
        .filter((id) => Number.isInteger(id) && id > 0);

      if (numericIds.length > 0) {
        const correctAnswersQuery = await pool.query(
          `SELECT
             id,
             question,
             option_a,
             option_b,
             option_c,
             option_d,
             correct_answer,
             explanation
           FROM questions
           WHERE id = ANY($1)`,
          [numericIds]
        );
        correctAnswersQuery.rows.forEach((q) => {
          correctAnswersMap[String(q.id)] = {
            ...q,
            question_id: q.id,
            local_question_id: q.id,
            source: 'local',
          };
        });
      }
    }

    let score = 0;
    const results = answers.map((answer) => {
      const question = correctAnswersMap[String(answer.questionId)];
      if (!question) {
        return {
          questionId: answer.questionId,
          localQuestionId: null,
          questionText: 'Question unavailable',
          options: {},
          userAnswer: answer.selectedAnswer,
          correctAnswer: null,
          isCorrect: false,
          explanation: null,
          source: 'unknown',
        };
      }

      const isCorrect = answer.selectedAnswer === question.correct_answer;
      if (isCorrect) score += 1;

      return {
        questionId: answer.questionId,
        localQuestionId: Number.isInteger(question.local_question_id) ? question.local_question_id : null,
        questionText: question.question,
        options: {
          A: question.option_a,
          B: question.option_b,
          C: question.option_c,
          D: question.option_d,
        },
        userAnswer: answer.selectedAnswer,
        correctAnswer: question.correct_answer,
        isCorrect,
        explanation: question.explanation,
        source: question.source || 'live',
      };
    });

    const totalQuestions = answers.length;
    const percentage = Math.round((score / totalQuestions) * 100);

    const insertQuizRes = await pool.query(
      `INSERT INTO quiz_results (user_id, topic_id, score, total_questions, correct_answers, wrong_answers, time_taken, percentage, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       RETURNING id`,
      [userId, topicId, score, totalQuestions, score, totalQuestions - score, timeTaken, percentage]
    );
    const quizResultId = insertQuizRes.rows[0]?.id;

    // Persist per-question attempt items synchronously in one batch insert so Doubt Chat has every item immediately
    const validItems = results.filter((item) => item.correctAnswer !== null);
    if (quizResultId && validItems.length > 0) {
      const values = [];
      const placeholders = validItems.map((item, idx) => {
        const base = idx * 10;
        values.push(
          quizResultId,
          userId,
          topicId,
          item.localQuestionId,
          item.questionText,
          item.userAnswer,
          item.correctAnswer,
          item.isCorrect,
          item.explanation,
          item.source || 'quizapi'
        );
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, $${base + 10})`;
      });

      await pool
        .query(
          `INSERT INTO quiz_attempt_items
             (quiz_result_id, user_id, topic_id, question_id, question_text, selected_answer, correct_answer, is_correct, explanation, source)
           VALUES ${placeholders.join(', ')}`,
          values
        )
        .catch((err) => console.error('Failed to store quiz_attempt_items:', err.message));
    }

    // Run Node.js mastery/decay engine + email notification asynchronously
    updateMasteryAndRecommendation(userId, Number(topicId), {
      topic_id: Number(topicId),
      score,
      total_questions: totalQuestions,
      percentage,
      time_taken: timeTaken,
    }).catch((err) => console.error('Mastery recommendation error:', err.message));

    Promise.all([
      pool.query('SELECT name, email FROM users WHERE id = $1', [userId]),
      pool.query('SELECT topic_name FROM topics WHERE id = $1', [topicId]),
    ])
      .then(([userRes, topicRes]) => {
        const user = userRes.rows[0];
        const topicName = topicRes.rows[0]?.topic_name || `Topic #${topicId}`;
        if (user?.email) {
          return sendQuizCompletedEmail({
            to: user.email,
            name: user.name,
            topicName,
            score,
            totalQuestions,
            percentage,
            timeTakenSeconds: timeTaken,
          });
        }
      })
      .catch((err) => console.error('Quiz completion email failed:', err.message));

    res.json({
      score,
      totalQuestions,
      percentage,
      timeTaken,
      results,
    });
  } catch (error) {
    console.error('Error submitting quiz:', error);
    res.status(500).json({ error: 'Failed to submit quiz' });
  }
});

module.exports = router;
