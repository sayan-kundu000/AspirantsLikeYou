const http = require('http');
const { Server } = require('socket.io');
const env = require('./config/env');
const db = require('./services/dbAdapter');
const { createApp } = require('./app');
const { attachChatSocket } = require('./sockets/chatSocket');

async function start() {
  const dbMode = await db.init();
  const app = createApp();
  const server = http.createServer(app);

  const io = new Server(server, {
    cors: {
      origin: env.clientOrigin === '*' ? true : [env.clientOrigin, 'http://localhost:3000'],
      credentials: true,
    },
  });

  attachChatSocket(io);

  server.listen(env.port, () => {
    console.log(`[API] AspirantsLikeYou listening on http://localhost:${env.port} (DB: ${dbMode})`);
  });
}

start().catch((err) => {
  console.error('[FATAL] Failed to start server:', err);
  process.exit(1);
});
