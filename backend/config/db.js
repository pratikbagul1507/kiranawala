import mongoose from 'mongoose';

// On Vercel a warm function is reused between requests. Keep the connection on `global`
// so it is opened once per instance, not once per request.
const cache = (global.mongoose ||= { promise: null });

export function connectDB() {
  cache.promise ||= mongoose
    .connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 8000, // fail fast instead of hanging if Atlas is unreachable
      maxPoolSize: 10,
    })
    .catch((e) => { cache.promise = null; throw e; });
  return cache.promise;
}
