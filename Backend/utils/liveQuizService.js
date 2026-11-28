const crypto = require('crypto');

const QUIZAPI_BASE_URL = 'https://quizapi.io/api/v1/questions';
const OPENTDB_BASE_URL = process.env.OPENTDB_BASE_URL || 'https://opentdb.com/api.php';

/**
 * Maps each of the 8 CS subjects (and common aliases) to live QuizAPI queries
 * and OpenTDB categories so every subject gets domain-matched live questions.
 */
const SUBJECT_API_MAP = {
  dsa: {
    label: 'Data Structures',
    quizApiQueries: [
      { category: 'Data Structures', limit: 25 },
      { tags: 'trees', limit: 20 },
      { tags: 'data-structures', limit: 20 },
    ],
    opentdbCategory: 18,
  },
  algorithms: {
    label: 'Algorithms',
    quizApiQueries: [
      { category: 'Algorithms', limit: 25 },
      { tags: 'algorithms', limit: 20 },
    ],
    opentdbCategory: 18,
  },
  dbms: {
    label: 'Database Management Systems',
    quizApiQueries: [
      { tags: 'sql', limit: 20 },
      { category: 'PostgreSQL', limit: 20 },
      { tags: 'database', limit: 20 },
    ],
    opentdbCategory: 18,
  },
  os: {
    label: 'Operating Systems',
    quizApiQueries: [
      { tags: 'linux', limit: 20 },
      { tags: 'processes', limit: 20 },
      { category: 'Site Reliability', limit: 20 },
    ],
    opentdbCategory: 18,
  },
  cn: {
    label: 'Computer Networks',
    quizApiQueries: [
      { tags: 'networking', limit: 20 },
      { tags: 'http', limit: 20 },
    ],
    opentdbCategory: 18,
  },
  oop: {
    label: 'Object-Oriented Programming',
    quizApiQueries: [
      { tags: 'oop', limit: 20 },
      { category: 'Design Patterns', limit: 20 },
      { category: 'Java', limit: 20 },
    ],
    opentdbCategory: 18,
  },
  'web development': {
    label: 'Web Development',
    quizApiQueries: [
      { category: 'React', limit: 20 },
      { category: 'REST API', limit: 20 },
      { category: 'CSS', limit: 20 },
    ],
    opentdbCategory: 18,
  },
  'ai/ml': {
    label: 'AI & Machine Learning',
    quizApiQueries: [
      { category: 'Data Science', limit: 15 },
      { category: 'Statistics', limit: 20 },
      { category: 'Probability', limit: 20 },
    ],
    opentdbCategory: 18,
  },
};

const TOPIC_ALIASES = {
  'data structures': 'dsa',
  'computer networks': 'cn',
  database: 'dbms',
  'operating systems': 'os',
  'operating system': 'os',
  'object-oriented programming': 'oop',
  'ai and ml': 'ai/ml',
  aiml: 'ai/ml',
};

function resolveSubjectConfig(topicName = '') {
  const normalized = String(topicName).trim().toLowerCase();
  const key = TOPIC_ALIASES[normalized] || normalized;
  return (
    SUBJECT_API_MAP[key] || {
      label: topicName || 'Computer Science',
      quizApiQueries: [{ category: 'Algorithms', limit: 20 }],
      opentdbCategory: 18,
    }
  );
}

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isCleanEnglishText(text) {
  if (!text || typeof text !== 'string') return false;
  // Filter non-Latin localized questions (e.g., Indonesian) while keeping math symbols
  return !/[^\x00-\x7F\u2010-\u2027°±×÷≤≥≠≈√π]/.test(text);
}

function decodeBase64(value) {
  if (!value) return '';
  return Buffer.from(String(value), 'base64').toString('utf8');
}

function normalizeQuestionPayload({
  externalId,
  question,
  correctAnswer,
  incorrectAnswers,
  explanation,
  difficulty,
  category,
  tags,
  source,
}) {
  if (!question || !correctAnswer || !Array.isArray(incorrectAnswers) || incorrectAnswers.length < 3) {
    return null;
  }

  const allTexts = [question, correctAnswer, ...incorrectAnswers.slice(0, 3)].map((t) =>
    String(t).trim()
  );
  if (allTexts.some((t) => !t || !isCleanEnglishText(t))) {
    return null;
  }

  const uniqueOptions = Array.from(new Set([allTexts[1], allTexts[2], allTexts[3], allTexts[4]]));
  if (uniqueOptions.length !== 4) {
    return null;
  }

  const shuffled = shuffleArray(uniqueOptions);
  return {
    externalId: String(externalId),
    question: allTexts[0],
    option_a: shuffled[0],
    option_b: shuffled[1],
    option_c: shuffled[2],
    option_d: shuffled[3],
    correct_answer: allTexts[1],
    explanation: explanation ? String(explanation).trim() : null,
    difficulty: String(difficulty || 'medium').toLowerCase(),
    category: category || null,
    tags: Array.isArray(tags) ? tags.slice(0, 5) : [],
    source,
  };
}

/**
 * Fetches live 4-option CS questions from QuizAPI (quizapi.io) for a given subject.
 */
async function fetchFromQuizApi({ topicName, amount = 8, difficulty = 'all' }) {
  const apiKey = process.env.QUIZAPI_KEY;
  if (!apiKey) {
    return { questions: [], error: 'QUIZAPI_KEY is not configured' };
  }

  const config = resolveSubjectConfig(topicName);
  const queries = shuffleArray(config.quizApiQueries);
  const pool = [];
  const seenIds = new Set();
  const seenTexts = new Set();

  for (const queryDef of queries) {
    const params = new URLSearchParams({
      api_key: apiKey,
      limit: String(queryDef.limit || 20),
    });

    if (queryDef.category) params.set('category', queryDef.category);
    if (queryDef.tags) params.set('tags', queryDef.tags);
    if (difficulty && difficulty !== 'all') {
      params.set('difficulty', String(difficulty).toUpperCase());
    }

    // Pick a random starting offset (0, 15, or 30) to serve varied live sets;
    // falls back to offset=0 cleanly if fewer questions remain at that offset.
    const candidateOffsets = queryDef.category ? [0, 15, 30] : [0, 15];
    const randomOffset = candidateOffsets[crypto.randomInt(0, candidateOffsets.length)];
    if (randomOffset > 0) {
      params.set('offset', String(randomOffset));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      let response = await fetch(`${QUIZAPI_BASE_URL}?${params.toString()}`, {
        signal: controller.signal,
      });
      let payload = response.ok ? await response.json() : null;
      let rows = Array.isArray(payload?.data) ? payload.data : [];

      if (rows.length === 0 && randomOffset > 0) {
        params.delete('offset');
        response = await fetch(`${QUIZAPI_BASE_URL}?${params.toString()}`);
        payload = response.ok ? await response.json() : null;
        rows = Array.isArray(payload?.data) ? payload.data : [];
      }

      for (const item of rows) {
        if (item?.type !== 'MULTIPLE_CHOICE' || !Array.isArray(item.answers)) continue;
        if (seenIds.has(item.id) || seenTexts.has(item.text)) continue;

        const correctList = item.answers.filter((a) => a?.isCorrect && a?.text);
        const incorrectList = item.answers.filter((a) => !a?.isCorrect && a?.text);
        if (correctList.length !== 1 || incorrectList.length < 3) continue;

        const normalized = normalizeQuestionPayload({
          externalId: `quizapi_${item.id}`,
          question: item.text,
          correctAnswer: correctList[0].text,
          incorrectAnswers: incorrectList.map((a) => a.text),
          explanation: item.explanation,
          difficulty: item.difficulty,
          category: item.category || config.label,
          tags: item.tags,
          source: 'quizapi',
        });

        if (normalized) {
          seenIds.add(item.id);
          seenTexts.add(item.text);
          pool.push(normalized);
        }
      }

      // If filter + difficulty yielded plenty, break early to keep latency snappy
      if (pool.length >= amount * 2) break;
    } catch {
      // Continue to remaining query definitions
    } finally {
      clearTimeout(timer);
    }
  }

  // If strict difficulty filter returned fewer than requested, retry without difficulty restriction
  if (pool.length < amount && difficulty && difficulty !== 'all') {
    const fallbackRes = await fetchFromQuizApi({ topicName, amount, difficulty: 'all' });
    for (const q of fallbackRes.questions) {
      if (!seenTexts.has(q.question)) {
        seenTexts.add(q.question);
        pool.push(q);
      }
    }
  }

  return {
    questions: shuffleArray(pool).slice(0, amount),
    provider: 'quizapi',
  };
}

/**
 * Fetches live Base64-encoded MCQs from OpenTDB (supports category 18: Computers or 30: Gadgets).
 */
async function fetchFromOpenTdb({
  amount = 8,
  difficulty = 'all',
  category = 18,
}) {
  const params = new URLSearchParams({
    amount: String(Math.min(Math.max(Number(amount) || 8, 1), 20)),
    category: String(category || 18),
    type: 'multiple',
    encode: 'base64',
  });

  if (difficulty && difficulty !== 'all') {
    params.set('difficulty', String(difficulty).toLowerCase());
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(`${OPENTDB_BASE_URL}?${params.toString()}`, {
      signal: controller.signal,
    });
    if (!response.ok) {
      return { questions: [], error: `OpenTDB HTTP ${response.status}` };
    }

    const payload = await response.json();
    if (payload?.response_code !== 0 || !Array.isArray(payload.results)) {
      return {
        questions: [],
        error: `OpenTDB response_code=${payload?.response_code}`,
      };
    }

    const questions = [];
    payload.results.forEach((row, index) => {
      const normalized = normalizeQuestionPayload({
        externalId: `opentdb_${category}_${Date.now()}_${index}`,
        question: decodeBase64(row.question),
        correctAnswer: decodeBase64(row.correct_answer),
        incorrectAnswers: (row.incorrect_answers || []).map(decodeBase64),
        explanation: null,
        difficulty: decodeBase64(row.difficulty),
        category: decodeBase64(row.category),
        tags: [`opentdb-${category}`],
        source: 'opentdb',
      });
      if (normalized) questions.push(normalized);
    });

    return {
      questions: questions.slice(0, amount),
      provider: 'opentdb',
    };
  } catch (error) {
    return { questions: [], error: error.message };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Main orchestrator: serves live API questions per subject with smart fallback.
 * source options:
 *  - 'live' (default): QuizAPI per-subject -> OpenTDB Computer/Gadget fallback
 *  - 'quizapi': QuizAPI per-subject -> OpenTDB fallback
 *  - 'opentdb': OpenTDB (Base64) -> QuizAPI fallback if rate-limited
 *  - 'opentdb_gadgets': OpenTDB Category 30 (exact endpoint requested by user)
 */
async function fetchLiveQuestionsForTopic({
  topicName,
  amount = 8,
  difficulty = 'all',
  source = 'live',
}) {
  const safeAmount = Math.min(Math.max(Number(amount) || 8, 5), 15);
  const subjectConfig = resolveSubjectConfig(topicName);

  if (source === 'opentdb_gadgets' || source === 'opentdb') {
    const categoryId = source === 'opentdb_gadgets' ? 30 : subjectConfig.opentdbCategory;
    const otdRes = await fetchFromOpenTdb({
      amount: safeAmount,
      difficulty: difficulty === 'all' ? 'medium' : difficulty,
      category: categoryId,
    });
    if (otdRes.questions.length >= safeAmount) {
      return {
        questions: otdRes.questions.slice(0, safeAmount),
        source: source === 'opentdb_gadgets' ? 'opentdb_gadgets' : 'opentdb',
        providerLabel:
          source === 'opentdb_gadgets'
            ? 'OpenTDB Live (Science: Gadgets)'
            : 'OpenTDB Live (Science: Computers)',
      };
    }

    // If OpenTDB rate-limited (response_code=5) or short, top up / fall back via QuizAPI
    const qaFallback = await fetchFromQuizApi({ topicName, amount: safeAmount, difficulty });
    const merged = [...otdRes.questions, ...qaFallback.questions].slice(0, safeAmount);
    if (merged.length > 0) {
      return {
        questions: merged,
        source: otdRes.questions.length > 0 ? 'opentdb+quizapi' : 'quizapi',
        providerLabel:
          otdRes.questions.length > 0
            ? 'OpenTDB + QuizAPI Live'
            : 'QuizAPI Live (OpenTDB cooldown fallback)',
      };
    }
  }

  // Primary live CS path: QuizAPI mapped specifically to the 8 CS subjects
  const qaRes = await fetchFromQuizApi({ topicName, amount: safeAmount, difficulty });
  if (qaRes.questions.length >= safeAmount) {
    return {
      questions: qaRes.questions.slice(0, safeAmount),
      source: 'quizapi',
      providerLabel: `Live CS API · ${subjectConfig.label}`,
    };
  }

  // Secondary live fallback: OpenTDB Science: Computers (Category 18)
  const otdFallback = await fetchFromOpenTdb({
    amount: safeAmount - qaRes.questions.length,
    difficulty: difficulty === 'all' ? 'medium' : difficulty,
    category: subjectConfig.opentdbCategory,
  });

  const combined = [...qaRes.questions, ...otdFallback.questions].slice(0, safeAmount);
  return {
    questions: combined,
    source: combined.length > 0 ? (qaRes.questions.length > 0 ? 'quizapi' : 'opentdb') : 'local',
    providerLabel:
      combined.length > 0 ? `Live CS API · ${subjectConfig.label}` : 'Local CS Question Bank',
  };
}

module.exports = {
  SUBJECT_API_MAP,
  resolveSubjectConfig,
  fetchFromQuizApi,
  fetchFromOpenTdb,
  fetchLiveQuestionsForTopic,
};
