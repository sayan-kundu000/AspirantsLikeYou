const express = require('express');
const db = require('../services/dbAdapter');
const cache = require('../services/cacheService');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/analytics', requireAuth, requireAdmin, async (req, res) => {
  try {
    const [analytics, users] = await Promise.all([db.getAnalytics(), db.listUsers()]);
    res.json({
      ...analytics,
      cache: cache.stats(),
      users: users.slice(0, 30),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to compute analytics', detail: err.message });
  }
});

module.exports = router;
