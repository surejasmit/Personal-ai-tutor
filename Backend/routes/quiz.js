const express = require('express');
const pool = require('../config/db');
const authenticateToken = require('../middleware/authMiddleware');
const { sendQuizCompletedEmail } = require('../utils/emailService');
const { updateMasteryAndRecommendation } = require('../utils/masteryEngine');
const router = express.Router();

// Ensure per-question attempt tracking table exists on startup
(async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS quiz_attempt_items (
        id SERIAL PRIMARY KEY,
        quiz_result_id INT NOT NULL REFERENCES quiz_results(id) ON DELETE CASCADE,
        user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        topic_id INT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
        question_id INT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
        selected_answer TEXT,
        correct_answer TEXT,
        is_correct BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_quiz_attempt_items_user_created
        ON quiz_attempt_items (user_id, created_at DESC);
    `);
  } catch (err) {
    console.error('Could not ensure quiz_attempt_items table (non-fatal):', err.message);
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

    res.json({ topics: topicsQuery.rows });
  } catch (error) {
    console.error('Error fetching topics:', error);
    res.status(500).json({ error: 'Failed to fetch topics' });
  }
});

router.get('/start/:topicId', async (req, res) => {
  try {
    const { topicId } = req.params;

    const topicQuery = await pool.query(
      'SELECT topic_name FROM topics WHERE id = $1',
      [topicId]
    );

    if (topicQuery.rows.length === 0) {
      return res.status(404).json({ error: 'Topic not found' });
    }

    const questionsQuery = await pool.query(
      `SELECT
         id AS question_id,
         question,
         option_a,
         option_b,
         option_c,
         option_d
       FROM questions
       WHERE topic_id = $1
       ORDER BY RANDOM()
       LIMIT 8`,
      [topicId]
    );

    if (questionsQuery.rows.length < 8) {
      return res.status(400).json({ error: 'Not enough questions available for this topic' });
    }

    res.json({
      topicId: parseInt(topicId, 10),
      topicName: topicQuery.rows[0].topic_name,
      questions: questionsQuery.rows,
    });
  } catch (error) {
    console.error('Error fetching quiz questions:', error);
    res.status(500).json({ error: 'Failed to fetch quiz questions' });
  }
});

router.post('/submit', authenticateToken, async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const { topicId, answers, timeTaken } = req.body;

    if (!userId || !topicId || !Array.isArray(answers) || answers.length === 0 || timeTaken === undefined) {
      return res.status(400).json({ error: 'Invalid request data' });
    }

    const questionIds = answers.map((a) => a.questionId);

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
      [questionIds]
    );

    const correctAnswersMap = {};
    correctAnswersQuery.rows.forEach((q) => {
      correctAnswersMap[q.id] = q;
    });

    let score = 0;
    const results = answers.map((answer) => {
      const question = correctAnswersMap[answer.questionId];
      if (!question) {
        return {
          questionId: answer.questionId,
          questionText: 'Question unavailable',
          options: {},
          userAnswer: answer.selectedAnswer,
          correctAnswer: null,
          isCorrect: false,
          explanation: null,
        };
      }

      const isCorrect = answer.selectedAnswer === question.correct_answer;
      if (isCorrect) score += 1;

      return {
        questionId: answer.questionId,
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

    // Persist per-question attempt items so Doubt Chat knows exact missed questions
    if (quizResultId && results.length > 0) {
      Promise.all(
        results
          .filter((item) => item.questionId && item.correctAnswer !== null)
          .map((item) =>
            pool.query(
              `INSERT INTO quiz_attempt_items
                 (quiz_result_id, user_id, topic_id, question_id, selected_answer, correct_answer, is_correct)
               VALUES ($1, $2, $3, $4, $5, $6, $7)`,
              [
                quizResultId,
                userId,
                topicId,
                item.questionId,
                item.userAnswer,
                item.correctAnswer,
                item.isCorrect,
              ]
            )
          )
      ).catch((err) => console.error('Failed to store quiz_attempt_items:', err.message));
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
