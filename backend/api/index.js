import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import env from '../src/config/env.js';

/**
 * Vercel Serverless Function entry point.
 */
export default async function handler(req, res) {
  if (env.MONGODB_URI) {
    await connectDB();
  }
  return app(req, res);
}
