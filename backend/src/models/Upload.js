import mongoose from 'mongoose';

// Uploaded images live in MongoDB so they survive on serverless hosting (Vercel has no permanent disk).
const uploadSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  type: { type: String, required: true },
  data: { type: Buffer, required: true },
}, { timestamps: true });

export default mongoose.model('Upload', uploadSchema);
