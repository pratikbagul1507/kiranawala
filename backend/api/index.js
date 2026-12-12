// Vercel serverless entry: every request is rewritten to this file (see vercel.json)
import app, { connect } from '../src/app.js';

export default async function handler(req, res) {
  // Wait for MongoDB (cached after the first request) before handling anything.
  // If it fails, the app still answers (with CORS headers and a JSON error) instead of hanging.
  await connect().catch(() => {});
  return app(req, res);
}
