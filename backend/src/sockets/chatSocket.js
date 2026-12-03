const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config/env');
const db = require('../services/dbAdapter');
const { generateTutorReply } = require('../services/aiService');

function attachChatSocket(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) return next(new Error('Unauthorized'));
      const payload = jwt.verify(token, jwtSecret);
      const user = await db.findUserById(payload.sub);
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('session:join', ({ sessionId }) => {
      if (sessionId) socket.join(`session:${sessionId}`);
    });

    socket.on('chat:send', async (payload, ack) => {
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
        } = payload || {};
        if (!message || !String(message).trim()) {
          if (ack) ack({ error: 'Message text is required' });
          return;
        }

        let activeSession = sessionId ? await db.getSession(sessionId) : null;
        if (sessionId && (!activeSession || activeSession.userId !== socket.user.id)) {
          if (ack) ack({ error: 'Chat session not found' });
          return;
        }
        if (!activeSession) {
          activeSession = await db.createSession({
            userId: socket.user.id,
            title: String(message).trim().slice(0, 52),
            exam: exam || socket.user.targetExam || 'JEE_MAIN',
            branch: branch || socket.user.targetBranch || 'General',
            category: category || 'doubt-solver',
          });
        }

        const room = `session:${activeSession.id}`;
        socket.join(room);

        const history = await db.listMessages(activeSession.id);
        const userMessage = await db.createMessage({
          sessionId: activeSession.id,
          userId: socket.user.id,
          role: 'user',
          content: String(message).trim(),
        });

        io.to(room).emit('chat:user_message', { session: activeSession, message: userMessage });
        io.to(room).emit('chat:typing', { sessionId: activeSession.id, isTyping: true });

        const aiResult = await generateTutorReply({
          prompt: String(message).trim(),
          history,
          exam: exam || activeSession.exam,
          branch: branch || activeSession.branch,
          subject,
          chapter,
          category: category || activeSession.category,
          chatbotName: socket.user.preferences?.chatbotName || 'Acharya AI',
          responseStyle: socket.user.preferences?.responseStyle || 'step-by-step',
          includeLiveContext,
        });

        const assistantMessage = await db.createMessage({
          sessionId: activeSession.id,
          userId: socket.user.id,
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

        const updatedSession = await db.getSession(activeSession.id);
        io.to(room).emit('chat:typing', { sessionId: activeSession.id, isTyping: false });
        io.to(room).emit('chat:assistant_message', {
          session: updatedSession,
          message: assistantMessage,
        });

        if (ack) ack({ ok: true, session: updatedSession, userMessage, assistantMessage });
      } catch (err) {
        socket.emit('chat:error', { error: err.message });
        if (ack) ack({ error: err.message });
      }
    });
  });
}

module.exports = { attachChatSocket };
