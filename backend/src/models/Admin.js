import mongoose from 'mongoose';

// Kept apart from users, so the admin may share a mobile number with a shop or customer account.
const schema = new mongoose.Schema(
  { email: { type: String, required: true, unique: true, lowercase: true }, mobile: { type: String, index: true }, password: { type: String, required: true, select: false }, envKey: { type: String, select: false } },
  { timestamps: true }
);

export default mongoose.model('Admin', schema);
