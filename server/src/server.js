import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { aiStatus } from './services/ai.service.js';

async function main() {
  try {
    await connectDB(env.MONGODB_URI);
  } catch (err) {
    console.error(`[db] Could not connect to MongoDB: ${err.message}`);
    console.error('[db] Check MONGODB_URI in server/.env and that MongoDB is running.');
    process.exit(1);
  }
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    const ai = aiStatus();
    console.log(`GoalForge API listening on http://localhost:${env.PORT}`);
    console.log(
      `AI mode: ${ai.mode === 'mock' ? 'MOCK (deterministic sample responses)' : `Gemini (${ai.model})`}`,
    );
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main();
