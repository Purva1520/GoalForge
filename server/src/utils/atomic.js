import mongoose from 'mongoose';
import { dbSupportsTransactions } from '../config/db.js';

/**
 * Runs `fn(session)` inside a MongoDB transaction when the deployment supports it
 * (replica sets / Atlas). On a standalone dev server it runs without a session, so
 * callers should still order writes so that partial failure is recoverable.
 */
export async function runAtomic(fn) {
  if (!dbSupportsTransactions()) return fn(undefined);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
