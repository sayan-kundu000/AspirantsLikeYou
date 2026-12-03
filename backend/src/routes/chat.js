const express = require('express');
const db = require('../services/dbAdapter');
const { requireAuth } = require('../middleware/auth');
const { generateTutorReply, getAvailableProviders } = require('../services/aiService');

const router = express.Router();

router.get('/providers', (req, res) => {
  res.json(getAvailableProviders());
});

router.get('/sessions', requireAuth, async (req, res) => {
  const sessions = await db.listSessions(req.user.id);
  res.json({ sessions });
});

router.post('/sessions', requireAuth, async (req, res) => {
  const { title, exam, branch, category } = req.body || {};
  const session = await db.createSession({
    userId: req.user.id,
    title: title || `${exam || req.user.targetExam || 'JEE_MAIN'} Study Chat`,
    exam: exam || req.user.targetExam || 'JEE_MAIN',
    branch: branch || req.user.targetBranch || 'General',
    category: category || 'doubt-solver',
  });
  res.status(201).json({ session });
});

router.delete('/sessions/:sessionId', requireAuth, async (req, res) => {
  const deleted = await db.deleteSession(req.params.sessionId, req.user.id);
  if (!deleted) return res.status(404).json({ error: 'Session not found' });
  res.json({ deleted: true });
});

router.get('/sessions/:sessionId/messages', requireAuth, async (req, res) => {
  const session = await db.getSession(req.params.sessionId);
  if (!session || session.userId !== req.user.id) {
    return res.status(404).json({ error: 'Session not found' });
  }
  const messages = await db.listMessages(req.params.sessionId);
  res.json({ session, messages });
});

router.post('/message', requireAuth, async (req, res) => {
  try {
    const {
      sessionId,
      message,
      exam,
      branch,
      subject = '',
      chapter = '',
      category,
      includeLiveContext = true,
    } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Message text is required' });
    }

    let activeSession = sessionId ? await db.getSession(sessionId) : null;
    if (sessionId && (!activeSession || activeSession.userId !== req.user.id)) {
      return res.status(404).json({ error: 'Chat session not found' });
    }
    if (!activeSession) {
      activeSession = await db.createSession({
        userId: req.user.id,
        title: String(message).trim().slice(0, 48),
        exam: exam || req.user.targetExam || 'JEE_MAIN',
        branch: branch || req.user.targetBranch || 'General',
        category: category || 'doubt-solver',
      });
    }

    const history = await db.listMessages(activeSession.id);

    const userMsg = await db.createMessage({
      sessionId: activeSession.id,
      userId: req.user.id,
      role: 'user',
      content: String(message).trim(),
    });

    const aiResult = await generateTutorReply({
      prompt: String(message).trim(),
      history,
      exam: exam || activeSession.exam,
      branch: branch || activeSession.branch,
      subject,
      chapter,
      category: category || activeSession.category,
      chatbotName: req.user.preferences?.chatbotName || 'Acharya AI',
      responseStyle: req.user.preferences?.responseStyle || 'step-by-step',
      includeLiveContext,
    });

    const assistantMsg = await db.createMessage({
      sessionId: activeSession.id,
      userId: req.user.id,
      role: 'assistant',
      content: aiResult.content,
      provider: aiResult.provider,
      model: aiResult.model,
      latencyMs: aiResult.latencyMs,
      cached: aiResult.cached,
      references: aiResult.references,
    });

    if (history.length === 0) {
      await db.touchSession(activeSession.id, {
        title: String(message).trim().slice(0, 52),
        exam: exam || activeSession.exam,
        branch: branch || activeSession.branch,
        category: category || activeSession.category,
      });
    }

    return res.json({
      session: await db.getSession(activeSession.id),
      userMessage: userMsg,
      assistantMessage: assistantMsg,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to process chat message', detail: err.message });
  }
});

router.post('/messages/:messageId/rate', requireAuth, async (req, res) => {
  const { rating, feedbackComment } = req.body || {};
  const numRating = Number(rating);
  if (!Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5' });
  }
  const updated = await db.rateMessage(
    req.params.messageId,
    req.user.id,
    numRating,
    String(feedbackComment || '').slice(0, 500)
  );
  if (!updated) return res.status(404).json({ error: 'Message not found' });
  res.json({ message: updated });
});

module.exports = router;
