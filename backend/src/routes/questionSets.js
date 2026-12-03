const express = require('express');
const db = require('../services/dbAdapter');
const { requireAuth } = require('../middleware/auth');
const {
  PRESET_COUNTS,
  analyzePyqPatterns,
  generatePracticeQuestionSet,
} = require('../services/questionSetModelService');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { exam, branch, topic, search, limit } = req.query;
    const [sets, totalCount] = await Promise.all([
      db.listGeneratedQuestionSets({ exam, branch, topic, search, limit }),
      db.countGeneratedQuestionSets(),
    ]);
    const maxLimit = db.getQuestionSetsLimit();
    res.json({
      count: sets.length,
      totalInDatabase: totalCount,
      limit: maxLimit,
      remaining: Math.max(0, maxLimit - totalCount),
      presetCounts: PRESET_COUNTS,
      sets,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load generated question sets', detail: err.message });
  }
});

router.get('/:id', async (req, res) => {
  const set = await db.getGeneratedQuestionSet(req.params.id);
  if (!set) return res.status(404).json({ error: 'Question set not found' });
  res.json({ set });
});

router.post('/analyze-patterns', async (req, res) => {
  try {
    const { exam = 'JEE_MAIN', branch = 'Physics', subject = '', chapter = '', topic = '' } =
      req.body || {};
    const analysis = await analyzePyqPatterns({ exam, branch, subject, chapter, topic });
    res.json({ analysis });
  } catch (err) {
    res.status(500).json({ error: 'Failed to analyze PYQ patterns', detail: err.message });
  }
});

/**
 * Generate a pattern-based question set (supports 25, 35, 50, 70, 100, 125, 150, 250, Custom)
 * If saveToDb is true (default), adds it directly to the topic-generated question sets database (max 35,000).
 */
router.post('/generate', requireAuth, async (req, res) => {
  try {
    const {
      exam = 'JEE_MAIN',
      branch = 'Physics',
      subject = '',
      chapter = '',
      topic = '',
      count = 25,
      countOption = '25',
      title = '',
      saveToDb = true,
    } = req.body || {};

    const numCount = Number(count);
    if (!Number.isFinite(numCount) || numCount < 1 || numCount > 500) {
      return res
        .status(400)
        .json({ error: 'Question count must be a valid number between 1 and 500' });
    }

    const generated = await generatePracticeQuestionSet({
      exam,
      branch,
      subject,
      chapter,
      topic,
      count: numCount,
      countOption,
      title,
    });

    if (!saveToDb) {
      return res.json({ saved: false, set: generated });
    }

    const savedSet = await db.addGeneratedQuestionSet({
      ...generated,
      userId: req.user.id,
    });
    const totalInDatabase = await db.countGeneratedQuestionSets();
    const maxLimit = db.getQuestionSetsLimit();

    return res.status(201).json({
      saved: true,
      totalInDatabase,
      limit: maxLimit,
      remaining: Math.max(0, maxLimit - totalInDatabase),
      set: savedSet,
    });
  } catch (err) {
    if (err.code === 'LIMIT_EXCEEDED') {
      return res.status(400).json({ error: err.message, code: 'LIMIT_EXCEEDED' });
    }
    return res.status(500).json({ error: 'Failed to generate question set', detail: err.message });
  }
});

/**
 * Add an existing/custom question set payload into the topic-generated question sets database (max 35,000).
 */
router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      exam,
      branch,
      subject,
      chapter,
      topic,
      title,
      questions,
      countOption,
      patternAnalysis,
      provider,
      model,
    } = req.body || {};
    if (!title || !topic || !Array.isArray(questions) || questions.length === 0) {
      return res
        .status(400)
        .json({ error: 'title, topic, and a non-empty questions array are required' });
    }
    const savedSet = await db.addGeneratedQuestionSet({
      userId: req.user.id,
      exam: exam || 'JEE_MAIN',
      branch: branch || 'General',
      subject: subject || branch || 'General',
      chapter: chapter || 'All Chapters',
      topic,
      title,
      questionCount: questions.length,
      countOption: String(countOption || questions.length),
      patternAnalysis: patternAnalysis || {},
      questions,
      provider: provider || 'local',
      model: model || 'pyq-pattern-synthesizer-v1',
    });
    const totalInDatabase = await db.countGeneratedQuestionSets();
    return res.status(201).json({
      saved: true,
      totalInDatabase,
      limit: db.getQuestionSetsLimit(),
      set: savedSet,
    });
  } catch (err) {
    if (err.code === 'LIMIT_EXCEEDED') {
      return res.status(400).json({ error: err.message, code: 'LIMIT_EXCEEDED' });
    }
    return res.status(500).json({ error: 'Failed to add question set', detail: err.message });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  const removed = await db.removeGeneratedQuestionSet(
    req.params.id,
    req.user.id,
    req.user.role === 'admin'
  );
  if (!removed) {
    return res.status(404).json({ error: 'Question set not found or not owned by user' });
  }
  const totalInDatabase = await db.countGeneratedQuestionSets();
  res.json({
    removed: true,
    totalInDatabase,
    limit: db.getQuestionSetsLimit(),
    remaining: Math.max(0, db.getQuestionSetsLimit() - totalInDatabase),
  });
});

module.exports = router;
