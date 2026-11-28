const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authenticateToken = require('../middleware/authMiddleware');
const { calculateStudyStreak } = require('../utils/masteryEngine');

router.get('/:userId', authenticateToken, async (req, res) => {
  try {
    const requestedId = Number(req.params.userId);
    if (!requestedId || requestedId !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Forbidden: access denied' });
    }

    const [
      quizzesTaken,
      quizzesThisWeek,
      averageScore,
      topicsCompleted,
      topicsThisWeek,
      recentScores,
      cadenceRes,
      trackMasteryRes,
      currentStreak,
    ] = await Promise.all([
      pool.query('SELECT COUNT(*) AS total FROM quiz_results WHERE user_id = $1', [requestedId]),
      pool.query(
        `SELECT COUNT(*) AS total
         FROM quiz_results
         WHERE user_id = $1 AND created_at >= NOW() - INTERVAL '7 days'`,
        [requestedId]
      ),
      pool.query('SELECT AVG(percentage) AS average FROM quiz_results WHERE user_id = $1', [
        requestedId,
      ]),
      pool.query('SELECT COUNT(DISTINCT topic_id) AS total FROM quiz_results WHERE user_id = $1', [
        requestedId,
      ]),
      pool.query(
        `SELECT COUNT(DISTINCT topic_id) AS total
         FROM quiz_results
         WHERE user_id = $1 AND created_at >= NOW() - INTERVAL '7 days'`,
        [requestedId]
      ),
      pool.query(
        `SELECT percentage
         FROM quiz_results
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 2`,
        [requestedId]
      ),
      pool.query(
        `SELECT
           TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day_str,
           ROUND(AVG(percentage)) AS avg_pct,
           COUNT(id) AS quiz_count
         FROM quiz_results
         WHERE user_id = $1 AND created_at >= NOW() - INTERVAL '7 days'
         GROUP BY day_str
         ORDER BY day_str ASC`,
        [requestedId]
      ),
      pool.query(
        `SELECT
           t.id,
           t.topic_name AS label,
           ROUND(AVG(qr.percentage)) AS progress,
           COUNT(qr.id) AS attempts
         FROM quiz_results qr
         JOIN topics t ON t.id = qr.topic_id
         WHERE qr.user_id = $1
         GROUP BY t.id, t.topic_name
         ORDER BY MAX(qr.created_at) DESC
         LIMIT 4`,
        [requestedId]
      ),
      calculateStudyStreak(requestedId),
    ]);

    const latest = Number(recentScores.rows[0]?.percentage || 0);
    const previous = Number(recentScores.rows[1]?.percentage || 0);

    // Build real 7-day cadence array (today minus 6 days .. today)
    const cadenceMap = new Map(cadenceRes.rows.map((r) => [r.day_str, r]));
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weeklyCadence = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - i);
      const key = d.toISOString().slice(0, 10);
      const hit = cadenceMap.get(key);
      weeklyCadence.push({
        day: dayNames[d.getUTCDay()],
        pct: hit ? Number(hit.avg_pct) : 0,
        count: hit ? Number(hit.quiz_count) : 0,
      });
    }

    const trackProgress = trackMasteryRes.rows.map((r) => ({
      id: r.id,
      label: r.label,
      progress: Number(r.progress || 0),
      attempts: Number(r.attempts || 0),
    }));

    res.json({
      topicsCompleted: Number(topicsCompleted.rows[0].total),
      topicsThisWeek: Number(topicsThisWeek.rows[0].total),
      quizzesTaken: Number(quizzesTaken.rows[0].total),
      quizzesThisWeek: Number(quizzesThisWeek.rows[0].total),
      averageScore: Math.round(Number(averageScore.rows[0].average || 0)),
      scoreImprovement: latest - previous,
      currentStreak,
      weeklyCadence,
      trackProgress,
    });
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
