const express = require('express');
const { EXAMS } = require('../config/exams');
const db = require('../services/dbAdapter');
const { requireAuth } = require('../middleware/auth');
const { fetchHuggingFacePyqs } = require('../services/externalResourcesService');

const router = express.Router();

router.get('/exams', (req, res) => {
  res.json({ exams: EXAMS });
});

router.get('/', async (req, res) => {
  try {
    const { exam, branch, subject, search, difficulty, limit } = req.query;
    const pyqs = await db.queryPyqs({ exam, branch, subject, search, difficulty, limit });
    res.json({ count: pyqs.length, pyqs });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load PYQs', detail: err.message });
  }
});

/**
 * Sync live PYQs from Hugging Face Datasets Server API into local/MongoDB bank
 */
router.post('/sync-hf', async (req, res) => {
  try {
    const { datasetKey = 'nalanda', subject = '', limit = 10, offset = 0 } = req.body || {};
    const result = await fetchHuggingFacePyqs({ datasetKey, subject, limit, offset });
    const inserted = await db.upsertPyqs(result.items);
    res.json({
      dataset: result.dataset,
      fetched: result.count,
      newlyAdded: inserted,
      cached: result.cached,
      pyqs: result.items,
    });
  } catch (err) {
    res.status(502).json({
      error: 'Unable to reach Hugging Face Datasets Server right now',
      detail: err.message,
    });
  }
});

router.post('/:pyqId/bookmark', requireAuth, async (req, res) => {
  const { pyqId } = req.params;
  const current = new Set(req.user.bookmarkedPyqs || []);
  let bookmarked = false;
  if (current.has(pyqId)) {
    current.delete(pyqId);
  } else {
    current.add(pyqId);
    bookmarked = true;
  }
  const updated = await db.updateUser(req.user.id, { bookmarkedPyqs: Array.from(current) });
  res.json({ bookmarked, bookmarkedPyqs: updated.bookmarkedPyqs });
});

router.post('/:pyqId/solve', requireAuth, async (req, res) => {
  const { pyqId } = req.params;
  const current = new Set(req.user.solvedPyqs || []);
  current.add(pyqId);
  const updated = await db.updateUser(req.user.id, { solvedPyqs: Array.from(current) });
  res.json({ solvedPyqs: updated.solvedPyqs });
});

module.exports = router;
