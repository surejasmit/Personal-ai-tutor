const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const pool = require('../config/db');
const { ensureRagSchema, ingestPdfDocument } = require('./ragService');

const KB_DIR = path.join(__dirname, '..', 'knowledge-base');

/**
 * Renders a structured multi-page PDF into a Buffer using pdfkit.
 */
function buildPdfBuffer({ title, subtitle, sections }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Title Header
    doc.font('Helvetica-Bold').fontSize(20).fillColor('#141413').text(title);
    if (subtitle) {
      doc.moveDown(0.3).font('Helvetica').fontSize(11).fillColor('#555555').text(subtitle);
    }
    doc.moveDown(1);

    sections.forEach((sec, idx) => {
      if (idx > 0) doc.moveDown(0.7);
      if (sec.heading) {
        doc.font('Helvetica-Bold').fontSize(13).fillColor('#141413').text(sec.heading);
        doc.moveDown(0.25);
      }
      for (const para of sec.paragraphs || []) {
        doc.font('Helvetica').fontSize(10.5).fillColor('#222222').text(para, {
          lineGap: 3,
        });
        doc.moveDown(0.35);
      }
    });

    doc.end();
  });
}

function buildProjectGuideSections() {
  const readmePath = path.join(__dirname, '..', '..', 'README.md');
  const readme = fs.existsSync(readmePath) ? fs.readFileSync(readmePath, 'utf8') : '';

  return [
    {
      heading: '1. Personal AI Tutor — Project Overview & Purpose',
      paragraphs: [
        'Personal AI Tutor is a full-stack Computer Science adaptive learning platform designed for students and self-taught developers. It combines timed topic-wise MCQ diagnostics across 8 core CS subjects, recency-weighted mastery tracking, personalized next-topic recommendations, transactional email notifications, and a streaming Gemini AI tutor grounded in both student quiz telemetry and pgvector PDF retrieval.',
      ],
    },
    {
      heading: '2. Technology Stack & Brand Design System',
      paragraphs: [
        'Frontend: React 19, Vite 8, Tailwind CSS v4 (@theme + class-based .dark mode), React Router v7, and Lucide icons. Typography uses Poppins for headings and UI controls, Lora for body prose, and JetBrains Mono for technical metadata and code blocks. Brand colors: Dark #141413, Light #faf9f5, Subtle #e8e6dc, Mid Gray #b0aea5, Orange #d97757, Blue #6a9bcc, Green #788c5d.',
        'Backend: Node.js + Express 5 REST API connected to Supabase PostgreSQL (with SSL and pgvector 0.8.0). Authentication uses bcrypt password hashing and 7-day JWT Bearer tokens via authenticateToken middleware. Transactional emails (Welcome on signup, Security Alert on login, Score Summary on quiz completion) are delivered using Nodemailer via Gmail SMTP.',
        'AI & Vector Search: Google Gemini 2.5 Flash handles SSE streaming responses, while Google gemini-embedding-001 (768 dimensions) generates document and query embeddings stored in PostgreSQL pgvector with an HNSW cosine index.',
      ],
    },
    {
      heading: '3. Frontend Pages & Navigation Routes',
      paragraphs: [
        '/ (Landing): Editorial workbook split with live interactive diagnostic preview, sticky 4-step study loop, and filterable 8-track CS curriculum table.',
        '/signup, /login, /forgot-password: Account registration with offline security-question setup, JWT login, and 3-step offline password recovery.',
        '/dashboard (Study Desk): Asymmetric 2-column workspace showing recommended next move, 4-metric hairline ledger (Topics Attempted, Quizzes Completed, Average Accuracy, Study Streak), real 7-day cadence, recent track mastery, 1-click quiz launch list, and quick Doubt Chat launcher.',
        '/topics (/courses, /quizzes): Searchable and filterable syllabus directory and card grid for all 8 Computer Science tracks.',
        '/quiz/:topicId: Distraction-free exam mode with 8 random questions, 10-minute timer, clickable Question Map (1-8), and post-submission question-by-question review with stored explanations and Ask AI Why button.',
        '/ai-tutor: ML Advisor Brief displaying the personalized recommendation and routing thresholds (<50% revisit, 50-80% advance, >80% accelerate).',
        '/progress: Telemetry report with week-over-week comparisons, skill breakdown progress bars, 30-day consistency heatmap, topic sparklines, and activity timeline.',
        '/chatbot: Split Doubt Chat supporting Smart Mode (PDFs + Live Quiz Activity), Strict PDF Only Mode, CS & Quiz Tutor Mode, Direct vs Socratic Coach style, persistent chat threads, and multi-PDF pgvector RAG.',
        '/profile: Account profile editing, password change, and Light/Dark theme switcher.',
      ],
    },
    {
      heading: '4. Backend API Routes & Database Schema',
      paragraphs: [
        'Auth (/api/auth): POST /register, POST /login, POST /forgot-password/question, POST /forgot-password/verify, POST /forgot-password/reset.',
        'Quiz (/api/quiz): GET /topics, GET /start/:topicId, POST /submit (JWT protected; stores quiz_results + quiz_attempt_items, updates mastery/progress, emails quiz report).',
        'Dashboard, Progress & Recommendations: GET /api/dashboard/:userId, GET /api/myprogress/* (skill-reader, heatmap, weekly-comparison, topic-journey, timeline), GET /api/recommendation/:userId, POST /api/recommendation/:userId/refresh — all protected by JWT and user ownership checks.',
        'Chatbot & RAG (/api/chatbot, /api/rag): GET/DELETE /api/chatbot/sessions, POST /api/chatbot/message (SSE stream with learner quiz context + pgvector retrieval), GET /api/rag/documents, POST /api/rag/upload (multi-PDF up to 50 MB), DELETE /api/rag/documents/:id.',
        'Database Tables: users, topics, questions, quiz_results, quiz_attempt_items, progress, recommendations, chat_sessions, chat_messages, documents, document_chunks (embedding vector(768)).',
      ],
    },
    {
      heading: '5. Mastery Engine & README Reference',
      paragraphs: [
        'The Node.js mastery engine (Backend/utils/masteryEngine.js) computes recency-weighted mastery (14-day half-life) and retention decay after 7 days without practice, syncs weak_topics (<65%), strong_topics (>=80%), and average_score into the progress table, calculates consecutive UTC study streaks, and generates next-topic recommendations.',
        readme ? `Original Project README Reference:\n${readme.slice(0, 4500)}` : '',
      ].filter(Boolean),
    },
  ];
}

function slugifyFileName(index, topicName) {
  const num = String(index).padStart(2, '0');
  const slug = topicName
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${num}-${slug}-Study-Guide.pdf`;
}

async function seedAllKnowledgePdfs({ force = false } = {}) {
  await ensureRagSchema();
  if (!fs.existsSync(KB_DIR)) {
    fs.mkdirSync(KB_DIR, { recursive: true });
  }

  const results = [];

  // 1. Project Guide PDF
  const projectFileName = '00-Personal-AI-Tutor-Project-Guide.pdf';
  const existingProject = await pool.query(
    'SELECT id FROM documents WHERE is_system = TRUE AND file_name = $1 LIMIT 1',
    [projectFileName]
  );

  if (force || existingProject.rows.length === 0) {
    const projectBuffer = await buildPdfBuffer({
      title: 'Personal AI Tutor — Complete Project & Architecture Guide',
      subtitle: 'Official System Documentation, API Reference, Database Schema & Workflows',
      sections: buildProjectGuideSections(),
    });
    fs.writeFileSync(path.join(KB_DIR, projectFileName), projectBuffer);
    const doc = await ingestPdfDocument({
      userId: null,
      fileName: projectFileName,
      buffer: projectBuffer,
      isSystem: true,
      replaceExisting: true,
    });
    results.push(doc);
  }

  // 2. All 8 CS Subject Study Guide PDFs generated from live topics + questions bank
  const topicsRes = await pool.query(
    'SELECT id, topic_name, description FROM topics ORDER BY id ASC'
  );

  for (let i = 0; i < topicsRes.rows.length; i++) {
    const topic = topicsRes.rows[i];
    const fileName = slugifyFileName(i + 1, topic.topic_name);

    const existingTopicDoc = await pool.query(
      'SELECT id FROM documents WHERE is_system = TRUE AND file_name = $1 LIMIT 1',
      [fileName]
    );

    if (!force && existingTopicDoc.rows.length > 0) {
      continue;
    }

    const qRes = await pool.query(
      `SELECT question, correct_answer, explanation, difficulty
       FROM questions
       WHERE topic_id = $1
       ORDER BY id ASC`,
      [topic.id]
    );

    const sections = [
      {
        heading: `${topic.topic_name} — Subject Overview`,
        paragraphs: [
          topic.description || `Core computer science reference guide for ${topic.topic_name}.`,
          `This study guide compiles ${qRes.rows.length} curated concepts, verified answers, and explanations from the Personal AI Tutor curriculum bank for ${topic.topic_name}.`,
        ],
      },
    ];

    // Group questions into clean sections of 8 concepts per section
    for (let start = 0; start < qRes.rows.length; start += 8) {
      const slice = qRes.rows.slice(start, start + 8);
      sections.push({
        heading: `Concepts ${start + 1}–${start + slice.length}`,
        paragraphs: slice.map((q, offset) => {
          const num = start + offset + 1;
          const diff = q.difficulty ? ` [${q.difficulty}]` : '';
          const exp = q.explanation ? ` Explanation: ${q.explanation}` : '';
          return `Q${num}${diff}: ${q.question}\nAnswer: ${q.correct_answer}.${exp}`;
        }),
      });
    }

    const pdfBuffer = await buildPdfBuffer({
      title: `${topic.topic_name} — Complete Study Guide`,
      subtitle: `Personal AI Tutor Curriculum Reference (${qRes.rows.length} Core Concepts)`,
      sections,
    });

    fs.writeFileSync(path.join(KB_DIR, fileName), pdfBuffer);
    const doc = await ingestPdfDocument({
      userId: null,
      fileName,
      buffer: pdfBuffer,
      isSystem: true,
      replaceExisting: true,
    });
    results.push(doc);
  }

  return results;
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  const force = process.argv.includes('--force');
  seedAllKnowledgePdfs({ force })
    .then((docs) => {
      console.log(`Seeded ${docs.length} system PDF(s) into pgvector:`);
      docs.forEach((d) =>
        console.log(` - ${d.file_name} (${d.page_count} pages, ${d.chunk_count} chunks)`)
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed knowledge PDFs:', err);
      process.exit(1);
    });
}

module.exports = { seedAllKnowledgePdfs };
