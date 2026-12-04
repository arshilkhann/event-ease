import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { startWorkerLoop } from './jobs/worker.jobs.js';

async function bootstrap() {
  await connectDatabase();
  const app = createApp();

  const server = app.listen(env.PORT, '0.0.0.0', () => {
    logger.info(`Event Ease API listening on port ${env.PORT}`);
  });

  const workerTimer = env.WORKER_ENABLED ? startWorkerLoop(60_000) : null;

  const shutdown = async () => {
    logger.info('Shutting down gracefully...');
    if (workerTimer) clearInterval(workerTimer);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  logger.error('Failed to start server', { error: String(err) });
  process.exit(1);
});
