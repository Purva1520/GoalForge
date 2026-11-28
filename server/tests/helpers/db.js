import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB } from '../../src/config/db.js';

let mongod;

/** Use TEST_MONGODB_URI if provided, otherwise an in-memory MongoDB. */
export async function startDb() {
  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    mongod = await MongoMemoryServer.create();
    uri = mongod.getUri('goalforge-test');
  }
  await connectDB(uri);
  await mongoose.connection.db.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
}

export async function stopDb() {
  await mongoose.connection.db?.dropDatabase();
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}
