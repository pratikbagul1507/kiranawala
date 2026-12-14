import mongoose from 'mongoose';

export const STATUSES = ['placed', 'accepted', 'packed', 'ready', 'out_for_delivery', 'delivered', 'cancelled'];

const orderSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    shop: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        name: String,
        unit: String,
        price: Number,
        qty: Number,
        image: String,
      },
    ],
    total: { type: Number, required: true },
    deliveryFee: { type: Number, default: 0 }, // already included in total
    distanceKm: Number,
    fulfilment: { type: String, enum: ['delivery', 'pickup'], default: 'delivery' },
    paymentMethod: { type: String, enum: ['phonepe', 'gpay', 'cod'], required: true },
    paymentRef: { type: String, trim: true, default: '' },
    // what the customer sent after paying by QR; the shop owner accepts or rejects it
    paymentProof: { utr: String, image: String, status: { type: String, enum: ['submitted', 'accepted', 'rejected'] }, warning: String, reason: String, at: Date },
    paymentStatus: { type: String, enum: ['pending', 'partial', 'paid'], default: 'pending' },
    amountPaid: { type: Number, default: 0 },
    payments: [{ amount: Number, note: String, at: { type: Date, default: Date.now }, _id: false }],
    // copies kept with the bill, so old records stay readable even if an account is removed
    customerInfo: { firstName: String, lastName: String, mobile: String, email: String },
    shopInfo: { name: String, mobile: String, email: String, address: String },
    deliveryAddress: { type: String, default: '' },
    deliveryLocation: { lat: Number, lng: Number },
    status: { type: String, enum: STATUSES, default: 'placed' },
    cancelReason: { type: String, trim: true },
    cancelledBy: { type: String, enum: ['customer', 'owner'] },
    paidAt: Date,
    history: [{ status: String, at: { type: Date, default: Date.now }, _id: false }],
  },
  { timestamps: true }
);

orderSchema.index({ shop: 1, createdAt: -1 });
// one UPI transaction can pay only one order
orderSchema.index({ 'paymentProof.utr': 1 }, { unique: true, partialFilterExpression: { 'paymentProof.utr': { $type: 'string' } } });
orderSchema.index({ customer: 1, createdAt: -1 });

export default mongoose.model('Order', orderSchema);
