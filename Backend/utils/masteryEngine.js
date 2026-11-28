const pool = require('../config/db');

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Formats a human-readable recommendation explanation grounded in score & decay.
 */
function buildRecommendationReason({
  percentage,
  recommendedTopic,
  currentTopicName,
  isDecayRefresher = false,
  daysSinceAttempt = 0,
}) {
  if (isDecayRefresher) {
    return `It has been ${daysSinceAttempt} days since your last '${recommendedTopic}' quiz. A quick refresher now will lock in long-term retention.`;
  }

  if (percentage < 50) {
    return `You scored ${percentage}% on '${currentTopicName}'. Revisit '${recommendedTopic}' and review the missed explanations to solidify core fundamentals.`;
  }

  if (percentage < 80) {
    return `You scored ${percentage}% on '${currentTopicName}'. Solid progress — '${recommendedTopic}' is the best next step to expand your mastery.`;
  }

  return `You scored ${percentage}% on '${currentTopicName}'. Strong mastery! Advance to '${recommendedTopic}' to balance your CS skill profile.`;
}

/**
 * Computes time-decayed mastery per topic for a user, syncs the `progress`
 * table (`weak_topics`, `strong_topics`, `average_score`, `last_quiz_date`),
 * and generates + stores a personalized recommendation.
 */
async function updateMasteryAndRecommendation(userId, latestTopicId, latestAttempt = null) {
  const [topicsRes, resultsRes] = await Promise.all([
    pool.query('SELECT id, topic_name FROM topics ORDER BY id ASC'),
    pool.query(
      `SELECT topic_id, percentage, time_taken, created_at
       FROM quiz_results
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    ),
  ]);

  const topics = topicsRes.rows;
  if (topics.length === 0) return null;

  const attempts = resultsRes.rows;
  if (attempts.length === 0 && !latestAttempt) return null;

  const now = Date.now();
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const statsByTopic = new Map();

  for (const row of attempts) {
    const daysAgo = Math.max(0, (now - new Date(row.created_at).getTime()) / MS_PER_DAY);
    // Exponential recency weight (14-day half-life)
    const recencyWeight = Math.exp(-daysAgo / 14);
    const pct = Number(row.percentage) || 0;

    if (!statsByTopic.has(row.topic_id)) {
      statsByTopic.set(row.topic_id, {
        weightedSum: 0,
        weightTotal: 0,
        rawSum: 0,
        count: 0,
        lastAttemptAt: new Date(row.created_at).getTime(),
      });
    }

    const entry = statsByTopic.get(row.topic_id);
    entry.weightedSum += pct * recencyWeight;
    entry.weightTotal += recencyWeight;
    entry.rawSum += pct;
    entry.count += 1;
  }

  const weakTopics = [];
  const strongTopics = [];
  let decayedCandidate = null;
  let totalPctSum = 0;
  let totalCount = 0;

  for (const topic of topics) {
    const stat = statsByTopic.get(topic.id);
    if (!stat) continue;

    const weightedAvg = stat.weightTotal > 0 ? stat.weightedSum / stat.weightTotal : 0;
    const daysSinceLast = Math.floor((now - stat.lastAttemptAt) / MS_PER_DAY);
    // Retention decay factor: gently decays after 7 days without practice
    const retentionFactor = daysSinceLast > 7 ? Math.exp(-(daysSinceLast - 7) / 30) : 1;
    const effectiveMastery = Math.round(weightedAvg * retentionFactor);

    totalPctSum += stat.rawSum;
    totalCount += stat.count;

    if (effectiveMastery < 65) {
      weakTopics.push(topic.topic_name);
    } else if (effectiveMastery >= 80) {
      strongTopics.push(topic.topic_name);
    }

    if (
      daysSinceLast >= 14 &&
      effectiveMastery < 75 &&
      (!decayedCandidate || daysSinceLast > decayedCandidate.daysSinceLast)
    ) {
      decayedCandidate = { topic, daysSinceLast, effectiveMastery };
    }
  }

  const overallAverage = totalCount > 0 ? Math.round(totalPctSum / totalCount) : 0;
  const lastQuizDate = attempts[0]?.created_at || new Date();

  // Upsert into `progress` table safely without requiring a unique constraint
  const existingProgress = await pool.query(
    'SELECT id FROM progress WHERE user_id = $1 LIMIT 1',
    [userId]
  );

  if (existingProgress.rows.length > 0) {
    await pool.query(
      `UPDATE progress
       SET weak_topics = $1, strong_topics = $2, average_score = $3, last_quiz_date = $4
       WHERE user_id = $5`,
      [weakTopics, strongTopics, overallAverage, lastQuizDate, userId]
    );
  } else {
    await pool.query(
      `INSERT INTO progress (user_id, weak_topics, strong_topics, average_score, last_quiz_date)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, weakTopics, strongTopics, overallAverage, lastQuizDate]
    );
  }

  // Decide next recommended topic
  const latestRow = latestAttempt || attempts[0];
  const activeTopicId = Number(latestTopicId || latestRow?.topic_id || topics[0].id);
  const currentTopicName = topicMap.get(activeTopicId)?.topic_name || 'Unknown Topic';
  const latestPct = Number(latestRow?.percentage ?? 0);

  const topicIds = topics.map((t) => t.id);
  const currentIndex = Math.max(0, topicIds.indexOf(activeTopicId));

  let recommendedTopicObj = topicMap.get(activeTopicId) || topics[0];
  let isDecayRefresher = false;
  let daysSinceAttempt = 0;

  if (latestPct < 50) {
    recommendedTopicObj = topicMap.get(activeTopicId) || topics[0];
  } else if (decayedCandidate && decayedCandidate.topic.id !== activeTopicId) {
    recommendedTopicObj = decayedCandidate.topic;
    isDecayRefresher = true;
    daysSinceAttempt = decayedCandidate.daysSinceLast;
  } else if (latestPct < 80) {
    const nextUnattempted = topics.find((t) => !statsByTopic.has(t.id) && t.id !== activeTopicId);
    recommendedTopicObj =
      nextUnattempted || topics[Math.min(currentIndex + 1, topics.length - 1)];
  } else {
    // High score: prioritize weakest attempted topic or skip ahead to an unattempted one
    const unattempted = topics.find((t) => !statsByTopic.has(t.id));
    if (unattempted) {
      recommendedTopicObj = unattempted;
    } else if (weakTopics.length > 0) {
      recommendedTopicObj =
        topics.find((t) => t.topic_name === weakTopics[0]) ||
        topics[Math.min(currentIndex + 2, topics.length - 1)];
    } else {
      recommendedTopicObj = topics[Math.min(currentIndex + 2, topics.length - 1)];
    }
  }

  const recommendationReason = buildRecommendationReason({
    percentage: latestPct,
    recommendedTopic: recommendedTopicObj.topic_name,
    currentTopicName,
    isDecayRefresher,
    daysSinceAttempt,
  });

  await pool.query(
    `INSERT INTO recommendations (user_id, recommended_topic, recommendation_reason, created_at)
     VALUES ($1, $2, $3, NOW())`,
    [userId, recommendedTopicObj.topic_name, recommendationReason]
  );

  return {
    recommended_topic: recommendedTopicObj.topic_name,
    recommendation_reason: recommendationReason,
    created_at: new Date().toISOString(),
  };
}

/**
 * Computes consecutive study streak days (counting from today or yesterday)
 * using distinct UTC dates from `quiz_results`.
 */
async function calculateStudyStreak(userId) {
  const res = await pool.query(
    `SELECT DISTINCT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day_str
     FROM quiz_results
     WHERE user_id = $1
     ORDER BY day_str DESC
     LIMIT 60`,
    [userId]
  );

  if (res.rows.length === 0) return 0;

  const dateSet = new Set(res.rows.map((r) => r.day_str));
  const today = new Date();
  const formatUTC = (d) => d.toISOString().slice(0, 10);

  const cursor = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  if (!dateSet.has(formatUTC(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (!dateSet.has(formatUTC(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (dateSet.has(formatUTC(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

module.exports = {
  updateMasteryAndRecommendation,
  calculateStudyStreak,
};
