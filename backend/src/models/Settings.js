import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true },
  payNumber: { type: String, default: '347853267' }, // PhonePe number shop owners pay to
  prices: {
    month: { type: Number, default: 500 },
    half: { type: Number, default: 2800 },
    year: { type: Number, default: 5000 },
  },
});

const Settings = mongoose.model('Settings', schema);

export const getSettings = () =>
  Settings.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, new: true, setDefaultsOnInsert: true });

export const plans = (s) => [
  { id: 'month', label: '1 month', months: 1, price: s.prices.month },
  { id: 'half', label: '6 months', months: 6, price: s.prices.half },
  { id: 'year', label: '1 year', months: 12, price: s.prices.year },
];
