const express = require('express');
const pool = require('../config/db');
const authenticateToken = require('../middleware/authMiddleware');
const { updateMasteryAndRecommendation } = require('../utils/masteryEngine');
const router = express.Router();

// GET latest recommendation for an authenticated user
router.get('/:userId', authenticateToken, async (req, res) => {
  try {
    const requestedId = Number(req.params.userId);
    if (!requestedId || requestedId !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Forbidden: access denied' });
    }

    const result = await pool.query(
      `SELECT recommended_topic, recommendation_reason, created_at
       FROM recommendations
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 1`,
      [requestedId]
    );

    if (result.rows.length > 0) {
      return res.json({
        hasRecommendation: true,
        recommendation: result.rows[0],
      });
    }

    const computed = await updateMasteryAndRecommendation(requestedId);
    if (computed) {
      return res.json({
        hasRecommendation: true,
        recommendation: computed,
      });
    }

    return res.json({
      hasRecommendation: false,
      message: 'Take a quiz to get your first recommendation!',
    });
  } catch (error) {
    console.error('Error fetching recommendation:', error);
    res.status(500).json({ error: 'Failed to fetch recommendation' });
  }
});

// POST force-recompute recommendation from latest mastery & decay state
router.post('/:userId/refresh', authenticateToken, async (req, res) => {
  try {
    const requestedId = Number(req.params.userId);
    if (!requestedId || requestedId !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Forbidden: access denied' });
    }

    const computed = await updateMasteryAndRecommendation(requestedId);
    if (!computed) {
      return res.json({
        hasRecommendation: false,
        message: 'Take a quiz to get your first recommendation!',
      });
    }

    return res.json({
      hasRecommendation: true,
      recommendation: computed,
    });
  } catch (error) {
    console.error('Error refreshing recommendation:', error);
    res.status(500).json({ error: 'Failed to refresh recommendation' });
  }
});

module.exports = router;
