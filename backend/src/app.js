const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const env = require('./config/env');
const db = require('./services/dbAdapter');
const { getAvailableProviders } = require('./services/aiService');

const authRoutes = require('./routes/auth');
const chatRoutes = require('./routes/chat');
const pyqRoutes = require('./routes/pyqs');
const resourceRoutes = require('./routes/resources');
const preferencesRoutes = require('./routes/preferences');
const adminRoutes = require('./routes/admin');
const questionSetsRoutes = require('./routes/questionSets');
const noteSetsRoutes = require('./routes/noteSets');
const mockTestsRoutes = require('./routes/mockTests');

function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(
    cors({
      origin: env.clientOrigin === '*' ? true : [env.clientOrigin, 'http://localhost:3000'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please wait a moment.' },
  });
  app.use('/api', apiLimiter);

  app.get('/api/health', async (req, res) => {
    res.json({
      status: 'ok',
      service: 'AspirantsLikeYou API',
      dbMode: db.mode,
      pyqsCount: await db.countPyqs(),
      aiProviders: getAvailableProviders(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/pyqs', pyqRoutes);
  app.use('/api/resources', resourceRoutes);
  app.use('/api/preferences', preferencesRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/question-sets', questionSetsRoutes);
  app.use('/api/note-sets', noteSetsRoutes);
  app.use('/api/mock-tests', mockTestsRoutes);

  app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
  });

  return app;
}

module.exports = { createApp };
