const http = require('http');
const env = require('./src/config/env');
const { connectDB, disconnectDB } = require('./src/config/db');
const { ensureUploadDirectories } = require('./src/config/storage');
const app = require('./src/app');

let server;

async function bootstrap() {
  ensureUploadDirectories();
  await connectDB();
  console.log('[MongoDB] Connected successfully');

  server = http.createServer(app);
  server.listen(env.PORT, () => {
    console.log(`[Server] Running in ${env.NODE_ENV} mode on http://localhost:${env.PORT}`);
  });
}

async function shutdown(signal) {
  console.log(`[Server] Received ${signal}. Closing gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

bootstrap().catch((err) => {
  console.error('[Startup] Failed to start server:', err.message);
  process.exit(1);
});
