import app from './app.js';
import env from './config/env.js';
import { connectDB } from './config/db.js';

async function startServer() {
  if (env.MONGODB_URI) {
    await connectDB();
    console.log('Connected to MongoDB');
  } else {
    console.warn('Warning: MONGODB_URI is not set. Database-backed routes will fail until configured.');
  }

  app.listen(env.PORT, () => {
    console.log(`MacroMate AI backend listening on http://localhost:${env.PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
