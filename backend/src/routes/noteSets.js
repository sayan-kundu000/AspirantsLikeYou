const express = require('express');
const db = require('../services/dbAdapter');
const { requireAuth } = require('../middleware/auth');
const { generateTopicNotes } = require('../services/notesModelService');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { exam, branch, topic, search, limit } = req.query;
    const [notes, totalCount] = await Promise.all([
      db.listGeneratedNoteSets({ exam, branch, topic, search, limit }),
      db.countGeneratedNoteSets(),
    ]);
    const maxLimit = db.getNoteSetsLimit();
    res.json({
      count: notes.length,
      totalInDatabase: totalCount,
      limit: maxLimit,
      remaining: Math.max(0, maxLimit - totalCount),
      notes,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load generated note sets', detail: err.message });
  }
});

router.get('/:id', async (req, res) => {
  const note = await db.getGeneratedNoteSet(req.params.id);
  if (!note) return res.status(404).json({ error: 'Note set not found' });
  res.json({ note });
});

/**
 * Generate super-simple yet comprehensive topic notes.
 * If saveToDb is true (default), adds it directly to the topic-generated notes sets database (max 35,000).
 */
router.post('/generate', requireAuth, async (req, res) => {
  try {
    const {
      exam = 'JEE_MAIN',
      branch = 'Physics',
      subject = '',
      chapter = '',
      topic = '',
      title = '',
      saveToDb = true,
    } = req.body || {};

    if (!String(topic || chapter || subject).trim()) {
      return res.status(400).json({ error: 'Subject, chapter, or topic is required to generate notes' });
    }

    const generated = await generateTopicNotes({ exam, branch, subject, chapter, topic, title });
    if (!saveToDb) {
      return res.json({ saved: false, note: generated });
    }

    const savedNote = await db.addGeneratedNoteSet({
      ...generated,
      userId: req.user.id,
    });
    const totalInDatabase = await db.countGeneratedNoteSets();
    const maxLimit = db.getNoteSetsLimit();

    return res.status(201).json({
      saved: true,
      totalInDatabase,
      limit: maxLimit,
      remaining: Math.max(0, maxLimit - totalInDatabase),
      note: savedNote,
    });
  } catch (err) {
    if (err.code === 'LIMIT_EXCEEDED') {
      return res.status(400).json({ error: err.message, code: 'LIMIT_EXCEEDED' });
    }
    return res.status(500).json({ error: 'Failed to generate note set', detail: err.message });
  }
});

/**
 * Add a custom/generated note set into the topic-generated notes sets database (max 35,000).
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
      summary,
      content,
      sections,
      references,
      provider,
      model,
    } = req.body || {};
    if (!title || !topic || !content) {
      return res.status(400).json({ error: 'title, topic, and content are required' });
    }
    const savedNote = await db.addGeneratedNoteSet({
      userId: req.user.id,
      exam: exam || 'JEE_MAIN',
      branch: branch || 'General',
      subject: subject || branch || 'General',
      chapter: chapter || 'All Chapters',
      topic,
      title,
      summary: summary || '',
      content,
      sections: sections || [],
      references: references || [],
      provider: provider || 'local',
      model: model || 'simple-detailed-notes-v1',
    });
    const totalInDatabase = await db.countGeneratedNoteSets();
    return res.status(201).json({
      saved: true,
      totalInDatabase,
      limit: db.getNoteSetsLimit(),
      note: savedNote,
    });
  } catch (err) {
    if (err.code === 'LIMIT_EXCEEDED') {
      return res.status(400).json({ error: err.message, code: 'LIMIT_EXCEEDED' });
    }
    return res.status(500).json({ error: 'Failed to add note set', detail: err.message });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  const removed = await db.removeGeneratedNoteSet(
    req.params.id,
    req.user.id,
    req.user.role === 'admin'
  );
  if (!removed) {
    return res.status(404).json({ error: 'Note set not found or not owned by user' });
  }
  const totalInDatabase = await db.countGeneratedNoteSets();
  res.json({
    removed: true,
    totalInDatabase,
    limit: db.getNoteSetsLimit(),
    remaining: Math.max(0, db.getNoteSetsLimit() - totalInDatabase),
  });
});

module.exports = router;
