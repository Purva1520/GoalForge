import mongoose from 'mongoose';

let supportsTransactions = false;

export async function connectDB(uri) {
  mongoose.set('strictQuery', true);
  mongoose.connection.on('error', (err) => console.error('[db] connection error:', err.message));
  mongoose.connection.on('disconnected', () => console.warn('[db] disconnected'));
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    // Transactions need a replica set or sharded cluster (MongoDB Atlas always is one).
    supportsTransactions = Boolean(hello.setName) || hello.msg === 'isdbgrid';
  } catch {
    supportsTransactions = false;
  }
  return mongoose.connection;
}

export function dbSupportsTransactions() {
  return supportsTransactions;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
