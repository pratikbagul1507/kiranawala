import mongoose from 'mongoose';

const shopSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, index: true },
    description: { type: String, trim: true, default: '' },
    email: String,
    mobile: String,
    address: { type: String, required: true, trim: true },
    area: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    pincode: { type: String, trim: true, default: '' },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    image: String, // optional shop front photo
    qrPhonePe: String, // uploaded image path
    qrGPay: String,
    upiId: String,
    rzpKeyId: String, // the shop's own Razorpay keys (optional): money goes straight to the shop
    rzpSecret: { type: String, select: false }, // encrypted
    deliveryRadiusKm: { type: Number, default: 3, min: 0, max: 100 }, // farthest home delivery distance; 0 = pickup only
    deliveryMode: { type: String, enum: ['pickup', 'delivery', 'both'], default: 'both' },
    perKmRate: { type: Number, default: 0, min: 0, max: 1000 }, // Rs per km beyond the first free km
    approval: { type: String, enum: ['draft', 'pending', 'approved', 'rejected'], default: 'draft' }, // draft = owner still setting up
    rejectReason: String,
    billing: { type: String, enum: ['free', 'paid'], default: 'paid' },
    subscriptionEnd: Date,
    paymentClaim: { plan: String, price: Number, txnId: String, at: Date },
    lastReminder: String,
    removed: { type: Boolean, default: false },
    isOpen: { type: Boolean, default: true },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

shopSchema.index({ name: 'text', address: 'text', area: 'text', city: 'text', state: 'text' });

export default mongoose.model('Shop', shopSchema);
