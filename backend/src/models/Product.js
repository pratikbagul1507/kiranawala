import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    shop: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: 'Other' },
    unit: { type: String, trim: true, default: '1 pc' },
    price: { type: Number, required: true, min: 0 },
    loose: { type: Boolean, default: true }, // customer may choose grams / millilitres
    catalogId: { type: String, index: true }, // item from the ready-made catalog
    image: String,
    inStock: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Product', productSchema);
