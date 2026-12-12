import mongoose from 'mongoose';
import env from './env.js';

const globalCache = globalThis.__macromateMongoose || {
  conn: null,
  promise: null,
};

globalThis.__macromateMongoose = globalCache;

/**
 * Establishes or reuses a cached Mongoose connection.
 * Designed for both persistent Node servers and Vercel Serverless Functions.
 * @param {string} [uri]
 * @returns {Promise<typeof mongoose>}
 */
export async function connectDB(uri = env.MONGODB_URI) {
  if (globalCache.conn && mongoose.connection.readyState === 1) {
    return globalCache.conn;
  }

  if (!uri) {
    throw new Error('MONGODB_URI is not configured');
  }

  if (!globalCache.promise) {
    globalCache.promise = mongoose
      .connect(uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      })
      .then((mongooseInstance) => mongooseInstance)
      .catch((err) => {
        globalCache.promise = null;
        throw err;
      });
  }

  globalCache.conn = await globalCache.promise;
  return globalCache.conn;
}

/**
 * Closes the active Mongoose connection and resets the serverless cache.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  globalCache.conn = null;
  globalCache.promise = null;
}

/**
 * Returns current connection state string.
 * @returns {string}
 */
export function getDBStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
}
