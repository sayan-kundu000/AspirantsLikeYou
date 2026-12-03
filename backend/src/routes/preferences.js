const express = require('express');
const db = require('../services/dbAdapter');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.put('/', requireAuth, async (req, res) => {
  try {
    const { chatbotName, theme, responseStyle, targetExam, targetBranch } = req.body || {};
    const nextPrefs = {
      ...(req.user.preferences || {}),
      ...(chatbotName ? { chatbotName: String(chatbotName).slice(0, 40) } : {}),
      ...(theme === 'dark' || theme === 'light' ? { theme } : {}),
      ...(responseStyle && ['step-by-step', 'concise', 'socratic'].includes(responseStyle)
        ? { responseStyle }
        : {}),
    };
    const updates = {
      preferences: nextPrefs,
      ...(targetExam ? { targetExam } : {}),
      ...(targetBranch ? { targetBranch } : {}),
    };
    const updated = await db.updateUser(req.user.id, updates);
    const { passwordHash, ...safeUser } = updated;
    res.json({ user: safeUser });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update preferences', detail: err.message });
  }
});

module.exports = router;
