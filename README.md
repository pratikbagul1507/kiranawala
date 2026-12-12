# KiranaWala – local kirana store marketplace (MERN)

React + Vite + Tailwind · Node/Express · MongoDB (Mongoose) · JWT in httpOnly cookie · Leaflet/OpenStreetMap maps.

## Run
1. Start MongoDB (service, or: `mongod --dbpath backend/.mongo-data`).
2. Backend: `cd backend && npm install && npm run seed && npm run dev`  → http://localhost:5000
3. Frontend: `cd frontend && npm install && npm run dev` → http://localhost:5173

## Demo logins (after `npm run seed`, password `Kirana@123`)
- Customer: `customer@example.com` or mobile `9999999999`
- Owners: `<shop-name-slug>@example.com`, e.g. `nair-stores@example.com`, `sharma-kirana-store@example.com`

## Flow
Home → Register (Owner / Customer) → Login (email or mobile + password) →
- Owner: add products (name, price, image) → dashboard to manage orders (accept → packed → out for delivery → delivered)
- Customer: shops (search, state/city filter, distance) → shop products → cart → pay (PhonePe QR / GPay QR / COD) → track order

All pages except Home / Register / Login require a session cookie; otherwise you are redirected to /login.
