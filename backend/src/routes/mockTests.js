const express = require('express');
const db = require('../services/dbAdapter');
const { requireAuth } = require('../middleware/auth');
const { MARKING_SCHEMES } = require('../config/markingSchemes');
const {
  PRESET_COUNTS,
  arrangeMockTest,
  evaluateMockTest,
} = require('../services/mockTestModelService');

const router = express.Router();

router.get('/marking-schemes', (req, res) => {
  res.json({ schemes: MARKING_SCHEMES, presetCounts: PRESET_COUNTS });
});

router.get('/', requireAuth, async (req, res) => {
  try {
    const mockTests = await db.listMockTests(req.user.id);
    res.json({ mockTests, presetCounts: PRESET_COUNTS, markingSchemes: MARKING_SCHEMES });
  } catch (err) {
    res.status(500).json({ error: 'Failed to list mock tests', detail: err.message });
  }
});

router.get('/:id', requireAuth, async (req, res) => {
  const mockTest = await db.getMockTest(req.params.id, req.user.id);
  if (!mockTest) return res.status(404).json({ error: 'Mock test not found' });
  res.json({ mockTest });
});

/**
 * Arrange a new Mock Test from BOTH the PYQ database & Topic-Generated Question Sets database
 * Options: 25, 35, 50, 70, 100, 125, 150, 250, Custom
 * Marks per question follow the chosen exam's official marking scheme.
 */
router.post('/arrange', requireAuth, async (req, res) => {
  try {
    const {
      exam = 'JEE_MAIN',
      branch = 'ALL',
      subject = 'ALL',
      chapter = 'All Chapters',
      topic = '',
      count = 25,
      countOption = '25',
      sourceMode = 'both',
      selectedSetIds = [],
      title = '',
    } = req.body || {};

    const numCount = Number(count);
    if (!Number.isFinite(numCount) || numCount < 1 || numCount > 500) {
      return res
        .status(400)
        .json({ error: 'Question count must be a valid number between 1 and 500' });
    }

    if (!['both', 'pyqs_only', 'generated_sets_only'].includes(sourceMode)) {
      return res.status(400).json({ error: 'Invalid sourceMode' });
    }

    const arranged = await arrangeMockTest({
      exam,
      branch,
      subject,
      chapter,
      topic,
      count: numCount,
      countOption,
      sourceMode,
      selectedSetIds,
      title,
    });

    const savedMock = await db.createMockTest({
      ...arranged,
      userId: req.user.id,
    });

    return res.status(201).json({ mockTest: savedMock });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to arrange mock test', detail: err.message });
  }
});

router.post('/:id/submit', requireAuth, async (req, res) => {
  try {
    const mockTest = await db.getMockTest(req.params.id, req.user.id);
    if (!mockTest) return res.status(404).json({ error: 'Mock test not found' });

    const { answers = {}, timeTakenSeconds = 0 } = req.body || {};
    const analysis = evaluateMockTest({ mockTest, answers, timeTakenSeconds });

    const updated = await db.submitMockTest(req.params.id, req.user.id, {
      answers,
      timeTakenSeconds,
      analysis,
    });

    return res.json({ mockTest: updated, analysis });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to evaluate mock test', detail: err.message });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  const deleted = await db.deleteMockTest(req.params.id, req.user.id);
  if (!deleted) return res.status(404).json({ error: 'Mock test not found' });
  res.json({ deleted: true });
});

module.exports = router;
