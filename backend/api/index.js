// Vercel serverless entry: every request is rewritten to this file (see vercel.json).
// Routes that need the database wait for it inside the app (see src/app.js); health, catalog and
// "am I logged in?" for guests answer straight away, even on a cold start.
import app from '../src/app.js';
export default app;
