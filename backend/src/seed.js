// Seed: sample kirana shops across Indian states with real branded products.
// NOTE: shop names/owners are SAMPLE data. Localities, pincodes & coordinates are real places;
// prices are approximate MRPs. Replace freely. Login for every seeded owner: password "Kirana@123".
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import Shop from './models/Shop.js';
import Product from './models/Product.js';
import Order from './models/Order.js';

// [name, category, unit, price]
const BASE = [
  ['Aashirvaad Whole Wheat Atta', 'Atta, Rice & Dal', '5 kg', 265],
  ['India Gate Basmati Rice', 'Atta, Rice & Dal', '5 kg', 560],
  ['Tata Sampann Toor Dal', 'Atta, Rice & Dal', '1 kg', 175],
  ['Fortune Sunlite Refined Sunflower Oil', 'Oil & Ghee', '1 L', 155],
  ['Amul Pure Ghee', 'Oil & Ghee', '500 ml', 330],
  ['Tata Salt', 'Masala & Salt', '1 kg', 28],
  ['MDH Garam Masala', 'Masala & Salt', '100 g', 95],
  ['Everest Turmeric Powder', 'Masala & Salt', '100 g', 38],
  ['Madhur Sugar', 'Sugar & Tea', '1 kg', 55],
  ['Tata Tea Gold', 'Sugar & Tea', '250 g', 150],
  ['Amul Taaza Toned Milk', 'Dairy', '500 ml', 29],
  ['Amul Butter', 'Dairy', '100 g', 62],
  ['Britannia Good Day Cashew Cookies', 'Biscuits & Snacks', '200 g', 40],
  ['Parle-G Gold Biscuits', 'Biscuits & Snacks', '250 g', 30],
  ['Maggi 2-Minute Masala Noodles', 'Biscuits & Snacks', '280 g', 60],
  ['Surf Excel Easy Wash Detergent', 'Household', '1 kg', 135],
  ['Vim Dishwash Bar', 'Household', '300 g', 30],
  ['Dettol Original Soap', 'Personal Care', '125 g', 48],
  ['Colgate Strong Teeth Toothpaste', 'Personal Care', '200 g', 120],
];

const REGIONAL = {
  Delhi: [['Haldiram\'s Aloo Bhujia', 'Biscuits & Snacks', '200 g', 55], ['Daawat Rozana Basmati Rice', 'Atta, Rice & Dal', '5 kg', 450]],
  Maharashtra: [['Kolhapuri Chivda (Chitale)', 'Biscuits & Snacks', '200 g', 70], ['Chitale Bandhu Shrikhand', 'Dairy', '250 g', 95]],
  Karnataka: [['Nandini Toned Milk', 'Dairy', '500 ml', 27], ['MTR Rava Idli Mix', 'Atta, Rice & Dal', '500 g', 120]],
  'Tamil Nadu': [['Aavin Toned Milk', 'Dairy', '500 ml', 25], ['Sakthi Sambar Powder', 'Masala & Salt', '200 g', 85]],
  'West Bengal': [['Mother Dairy Mishti Doi', 'Dairy', '400 g', 90], ['Radhuni Panch Phoron', 'Masala & Salt', '100 g', 40]],
  Gujarat: [['Gopal Namkeen Sev', 'Biscuits & Snacks', '200 g', 50], ['Sugam Dhokla Mix', 'Atta, Rice & Dal', '500 g', 95]],
  Rajasthan: [['Bikaji Bhujia Sev', 'Biscuits & Snacks', '400 g', 110], ['Saras Pure Ghee', 'Oil & Ghee', '500 ml', 320]],
  'Uttar Pradesh': [['Gulab Kesar Gud', 'Sugar & Tea', '1 kg', 70], ['Kachi Ghani Mustard Oil (Dhara)', 'Oil & Ghee', '1 L', 175]],
  Telangana: [['Vijaya Toned Milk', 'Dairy', '500 ml', 28], ['Priya Mango Pickle', 'Masala & Salt', '300 g', 110]],
  Kerala: [['Milma Toned Milk', 'Dairy', '500 ml', 30], ['Eastern Chilly Powder', 'Masala & Salt', '200 g', 90]],
  Punjab: [['Verka Lassi', 'Dairy', '200 ml', 20], ['Punjabi Wadi (Nutri)', 'Atta, Rice & Dal', '200 g', 55]],
  'Madhya Pradesh': [['Sanchi Toned Milk', 'Dairy', '500 ml', 28], ['Indori Sev (Ratlami)', 'Biscuits & Snacks', '200 g', 55]],
  Bihar: [['Sudha Toned Milk', 'Dairy', '500 ml', 27], ['Sattu Powder', 'Atta, Rice & Dal', '500 g', 70]],
  Odisha: [['Omfed Toned Milk', 'Dairy', '500 ml', 27], ['Pakhala Chura (Poha)', 'Atta, Rice & Dal', '500 g', 40]],
  Assam: [['Assam Tea (Tata Tea Premium)', 'Sugar & Tea', '250 g', 125], ['Joha Rice', 'Atta, Rice & Dal', '1 kg', 160]],
  'Himachal Pradesh': [['HP Apple Juice (HPMC)', 'Dairy', '1 L', 95], ['Himachali Rajma', 'Atta, Rice & Dal', '1 kg', 190]],
};

// name, owner [first,last], mobile, state, city, area, pincode, address, lat, lng
const SHOPS = [
  ['Sharma Kirana Store', ['Rakesh', 'Sharma'], '9810000001', 'Delhi', 'New Delhi', 'Chandni Chowk', '110006', 'Katra Neel, Chandni Chowk', 28.6562, 77.2300],
  ['Patil General & Kirana', ['Sunil', 'Patil'], '9820000002', 'Maharashtra', 'Mumbai', 'Dadar', '400014', 'Near Dadar Station, Dadar East', 19.0178, 72.8478],
  ['Gowda Provision Stores', ['Manjunath', 'Gowda'], '9880000003', 'Karnataka', 'Bengaluru', 'Jayanagar', '560011', '4th Block, Jayanagar', 12.925, 77.5938],
  ['Murugan Maligai', ['Murugan', 'S'], '9840000004', 'Tamil Nadu', 'Chennai', 'T. Nagar', '600017', 'Usman Road, T. Nagar', 13.0418, 80.2341],
  ['Das Grocery Mart', ['Subrata', 'Das'], '9830000005', 'West Bengal', 'Kolkata', 'Gariahat', '700029', 'Gariahat Market, Ballygunge', 22.5186, 88.365],
  ['Patel Kirana & Dairy', ['Jignesh', 'Patel'], '9825000006', 'Gujarat', 'Ahmedabad', 'Navrangpura', '380009', 'CG Road, Navrangpura', 23.0396, 72.56],
  ['Agarwal Super Store', ['Mukesh', 'Agarwal'], '9829000007', 'Rajasthan', 'Jaipur', 'Johari Bazaar', '302003', 'Johari Bazaar, Pink City', 26.9189, 75.8264],
  ['Gupta Kirana Bhandar', ['Anil', 'Gupta'], '9839000008', 'Uttar Pradesh', 'Lucknow', 'Aminabad', '226018', 'Aminabad Market', 26.8467, 80.9231],
  ['Reddy Provision Store', ['Venkat', 'Reddy'], '9849000009', 'Telangana', 'Hyderabad', 'Begum Bazaar', '500012', 'Begum Bazaar Main Road', 17.385, 78.473],
  ['Nair Stores', ['Rajesh', 'Nair'], '9847000010', 'Kerala', 'Kochi', 'Ernakulam', '682016', 'MG Road, Ernakulam', 9.9816, 76.2999],
  ['Singh Kirana Hub', ['Harpreet', 'Singh'], '9815000011', 'Punjab', 'Amritsar', 'Hall Bazaar', '143006', 'Hall Bazaar, Near Golden Temple', 31.62, 74.8765],
  ['Jain Kirana & General', ['Prakash', 'Jain'], '9826000012', 'Madhya Pradesh', 'Indore', 'Rajwada', '452002', 'Rajwada Chowk', 22.7196, 75.8577],
  ['Kumar Kirana Store', ['Sanjay', 'Kumar'], '9835000013', 'Bihar', 'Patna', 'Boring Road', '800001', 'Boring Road Chauraha', 25.6093, 85.1236],
  ['Mohanty Provision', ['Bikash', 'Mohanty'], '9437000014', 'Odisha', 'Bhubaneswar', 'Unit-1', '751009', 'Unit-1 Market', 20.27, 85.84],
  ['Bora Grocery Corner', ['Dipak', 'Bora'], '9435000015', 'Assam', 'Guwahati', 'Fancy Bazar', '781001', 'Fancy Bazar Main Road', 26.185, 91.744],
  ['Thakur Kirana', ['Rohit', 'Thakur'], '9816000016', 'Himachal Pradesh', 'Shimla', 'Lower Bazaar', '171001', 'Lower Bazaar, The Mall Road', 31.1048, 77.1734],
];

await mongoose.connect(process.env.MONGO_URI);
if ((await User.exists({ email: { $not: /@(example\.com)$/ } })) && !process.argv.includes('--force')) {
  console.log('STOPPED: real accounts and bills exist. Seeding would delete everything.\nOnly if you really want that: node src/seed.js --force');
  await mongoose.disconnect();
  process.exit(1);
}
await Promise.all([User.deleteMany({}), Shop.deleteMany({}), Product.deleteMany({}), Order.deleteMany({})]);
const hash = await bcrypt.hash('Kirana@123', 10);
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

for (const [name, [fn, ln], mobile, state, city, area, pincode, address, lat, lng] of SHOPS) {
  const owner = await User.create({
    role: 'owner', firstName: fn, lastName: ln, mobile,
    email: `${slugify(name)}@example.com`, password: hash,
  });
  const shop = await Shop.create({
    approval: 'approved', billing: 'free',
    owner: owner._id, name, slug: slugify(`${name}-${city}`), address, area, city, state, pincode,
    email: owner.email, mobile, location: { lat, lng },
    description: `Neighbourhood kirana store in ${area}, ${city}, ${state}.`, isSample: true,
  });
  const jitter = () => 1 + (Math.random() - 0.5) * 0.06; // small per-shop price variation
  const items = [...BASE, ...(REGIONAL[state] || [])];
  await Product.insertMany(items.map(([n, category, unit, price]) => ({
    shop: shop._id, name: n, category, unit, price: Math.round(price * jitter()), loose: false,
  })));
}

await User.create({
  role: 'customer', firstName: 'Demo', lastName: 'Customer', mobile: '9999999999',
  email: 'customer@example.com', password: hash, address: 'Connaught Place, New Delhi 110001',
  location: { lat: 28.6315, lng: 77.2167 },
});
console.log(`Seeded ${SHOPS.length} shops. Owner logins: <shop-slug>@example.com / Kirana@123 — customer: customer@example.com / Kirana@123`);
await mongoose.disconnect();
