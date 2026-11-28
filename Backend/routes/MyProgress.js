const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authenticateToken = require('../middleware/authMiddleware');

function verifyUserOwnership(req, res, paramValue) {
  const requestedId = Number(paramValue);
  if (!requestedId || requestedId !== Number(req.user.id)) {
    res.status(403).json({ error: 'Forbidden: access denied' });
    return null;
  }
  return requestedId;
}

router.get('/skill-reader/:UserId', authenticateToken, async (req, res) => {
  const userId = verifyUserOwnership(req, res, req.params.UserId);
  if (!userId) return;

  try {
    const result = await pool.query(
      `SELECT t.topic_name,
              ROUND(AVG(qr.percentage)) AS avg_score,
              COUNT(qr.id) AS attempts
       FROM quiz_results qr
       JOIN topics t ON qr.topic_id = t.id
       WHERE qr.user_id = $1
       GROUP BY t.topic_name
       ORDER BY avg_score DESC`,
      [userId]
    );

    res.json({ skills: result.rows });
  } catch (err) {
    console.error('Skill reader error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/heatmap/:UserId', authenticateToken, async (req, res) => {
  const userId = verifyUserOwnership(req, res, req.params.UserId);
  if (!userId) return;

  try {
    const result = await pool.query(
      `SELECT
         TO_CHAR(created_at, 'YYYY-MM-DD') AS date,
         COUNT(id) AS quiz_count
       FROM quiz_results
       WHERE user_id = $1
         AND created_at >= NOW() - INTERVAL '30 days'
       GROUP BY TO_CHAR(created_at, 'YYYY-MM-DD')
       ORDER BY date ASC`,
      [userId]
    );

    res.json({ heatmap: result.rows });
  } catch (err) {
    console.error('Heatmap error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/weekly-comparison/:userId', authenticateToken, async (req, res) => {
  const userId = verifyUserOwnership(req, res, req.params.userId);
  if (!userId) return;

  try {
    const [thisweek, lastWeek] = await Promise.all([
      pool.query(
        `SELECT
           COUNT(id) AS quizzes_taken,
           ROUND(AVG(percentage)) AS avg_score,
           SUM(time_taken) AS total_time
         FROM quiz_results
         WHERE user_id = $1
           AND created_at >= NOW() - INTERVAL '7 days'`,
        [userId]
      ),
      pool.query(
        `SELECT
           COUNT(id) AS quizzes_taken,
           ROUND(AVG(percentage)) AS avg_score,
           SUM(time_taken) AS total_time_seconds
         FROM quiz_results
         WHERE user_id = $1
           AND created_at >= NOW() - INTERVAL '14 days'
           AND created_at < NOW() - INTERVAL '7 days'`,
        [userId]
      ),
    ]);

    const current = thisweek.rows[0];
    const previous = lastWeek.rows[0];

    res.json({
      thisweek: {
        quizzes_taken: Number(current.quizzes_taken || 0),
        avg_score: Number(current.avg_score || 0),
        total_time: Number(current.total_time || 0),
      },
      lastweek: {
        quizzes_taken: Number(previous.quizzes_taken || 0),
        avg_score: Number(previous.avg_score || 0),
        total_time: Number(previous.total_time_seconds || 0),
      },
    });
  } catch (err) {
    console.error('Weekly comparison error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/topic-journey/:userId', authenticateToken, async (req, res) => {
  const userId = verifyUserOwnership(req, res, req.params.userId);
  if (!userId) return;

  try {
    const result = await pool.query(
      `SELECT
         t.topic_name,
         qr.percentage,
         qr.created_at,
         qr.time_taken,
         qr.correct_answers,
         qr.total_questions
       FROM quiz_results qr
       JOIN topics t ON t.id = qr.topic_id
       WHERE qr.user_id = $1
       ORDER BY t.topic_name ASC, qr.created_at ASC`,
      [userId]
    );

    const grouped = {};
    result.rows.forEach((row) => {
      if (!grouped[row.topic_name]) {
        grouped[row.topic_name] = [];
      }
      grouped[row.topic_name].push({
        percentage: row.percentage,
        date: row.created_at,
        timeTaken: row.time_taken,
        correctAnswers: row.correct_answers,
        totalQuestions: row.total_questions,
      });
    });

    const journey = Object.keys(grouped).map((topicName) => ({
      topic: topicName,
      attempts: grouped[topicName],
    }));

    res.json({ journey });
  } catch (error) {
    console.error('Topic journey error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/timeline/:userId', authenticateToken, async (req, res) => {
  const userId = verifyUserOwnership(req, res, req.params.userId);
  if (!userId) return;

  try {
    const result = await pool.query(
      `SELECT
         qr.id,
         t.topic_name,
         qr.percentage,
         qr.score,
         qr.total_questions,
         qr.correct_answers,
         qr.wrong_answers,
         qr.time_taken,
         qr.created_at
       FROM quiz_results qr
       JOIN topics t ON t.id = qr.topic_id
       WHERE qr.user_id = $1
       ORDER BY qr.created_at DESC
       LIMIT 20`,
      [userId]
    );

    res.json({ timeline: result.rows });
  } catch (error) {
    console.error('Timeline error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
