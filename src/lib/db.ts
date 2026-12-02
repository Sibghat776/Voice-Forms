import mongoose from "mongoose";
import { databaseName, getEnv } from "./config";

/**
 * Cached Mongoose connection for serverless environments.
 * Vercel can invoke many lambdas; each one keeps a single pooled connection.
 */
type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalForMongoose = globalThis as unknown as { __voiceFormsMongoose?: MongooseCache };

const cache: MongooseCache =
  globalForMongoose.__voiceFormsMongoose ?? (globalForMongoose.__voiceFormsMongoose = { conn: null, promise: null });

export async function connectDB(): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;
  if (!cache.promise) {
    const { MONGODB_URI } = getEnv();
    cache.promise = mongoose
      .connect(MONGODB_URI, {
        dbName: databaseName(),
        maxPoolSize: 10,
        minPoolSize: 0,
        serverSelectionTimeoutMS: 8000,
        bufferCommands: false,
      })
      .then((m) => m)
      .catch((err) => {
        cache.promise = null;
        throw err;
      });
  }
  cache.conn = await cache.promise;
  return cache.conn;
}

export async function disconnectDB() {
  if (cache.conn) {
    await cache.conn.disconnect();
    cache.conn = null;
    cache.promise = null;
  }
}
