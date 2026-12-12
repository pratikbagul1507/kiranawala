import mongoose from 'mongoose';

const locationSchema = new mongoose.Schema(
  { lat: { type: Number, required: true }, lng: { type: Number, required: true } },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['owner', 'customer'], required: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, unique: true, match: /^[6-9]\d{9}$/ },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    // customers: home address / location. owners: stored on Shop.
    address: { type: String, trim: true },
    location: locationSchema,
    language: { type: String, default: 'en' },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
