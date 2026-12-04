import { connectDatabase, disconnectDatabase } from './config/database.js';
import { logger } from './config/logger.js';
import { runAllWorkerTicks, startWorkerLoop } from './jobs/worker.jobs.js';

async function main() {
  await connectDatabase();
  await runAllWorkerTicks();
  const timer = startWorkerLoop(60_000);

  const shutdown = async () => {
    clearInterval(timer);
    await disconnectDatabase();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  logger.error('Worker failed to start', { error: String(err) });
  process.exit(1);
});
