import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    title: String,
    link: String,
    body: String,
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

schema.index({ user: 1, createdAt: -1 });

export default mongoose.model('Notification', schema);
