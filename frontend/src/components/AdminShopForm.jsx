import { useState } from 'react';
import MapPicker from './MapPicker.jsx';
import ImagePicker from './ImagePicker.jsx';
import PasswordInput from './PasswordInput.jsx';
import { api, strongPassword } from '../lib/api.js';

// Add a shop (shop = null) or edit one
export default function AdminShopForm({ shop, onSaved, onCancel }) {
  const o = shop?.owner || {};
  const [f, setF] = useState({
    shopName: shop?.name || '', shopAddress: shop?.address || '', city: shop?.city || '', state: shop?.state || '', pincode: shop?.pincode || '',
    firstName: o.firstName || '', lastName: o.lastName || '', mobile: o.mobile || '', email: o.email || '', password: '',
  });
  const [loc, setLoc] = useState(shop?.location || null);
  const [files, setFiles] = useState({ shopImage: null, qrPhonePe: null, qrGPay: null });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const input = (k, label, type = 'text') => (
    <label className="block text-xs font-semibold">{label}
      {(() => {
        const p = { className: 'input mt-1', value: f[k], autoComplete: 'off', onChange: (e) => { setF({ ...f, [k]: e.target.value }); setError(''); } };
        return type === 'password' ? <PasswordInput {...p} /> : <input type={type} {...p} />;
      })()}
    </label>
  );

  const submit = async (e) => {
    e.preventDefault();
    const required = ['shopName', 'shopAddress', 'firstName', 'lastName', 'mobile', 'email', ...(shop ? [] : ['password'])];
    if (required.some((k) => !f[k].trim()) || !loc) return setError('Fill every field and pin the shop on the map');
    if (f.password && !strongPassword(f.password)) return setError('Password needs 8+ characters with capital, small letter, number and symbol');
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    fd.append('lat', loc.lat); fd.append('lng', loc.lng);
    Object.entries(files).forEach(([k, v]) => v && fd.append(k, v));
    setBusy(true);
    try { await api(shop ? `/admin/shops/${shop._id}` : '/admin/shops', { method: shop ? 'PUT' : 'POST', form: fd }); await onSaved(shop ? 'Shop updated' : 'Shop added and live'); }
    catch (err) { setError(err.message); }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} noValidate className="card mt-4 space-y-4 p-5">
      <h2 className="text-lg font-bold">{shop ? `Edit ${shop.name}` : 'Add a new shop'}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {input('firstName', 'Owner first name')}{input('lastName', 'Owner last name')}
        {input('mobile', 'Mobile number', 'tel')}{input('email', 'Email', 'email')}
        {input('shopName', 'Shop name')}{input('password', shop ? 'New password (leave empty to keep)' : 'Password', 'password')}
      </div>
      <MapPicker label="Shop location" value={loc}
        onChange={(p, geo) => { setLoc(p); setError(''); if (geo) setF((x) => ({ ...x, shopAddress: x.shopAddress || geo.display, city: geo.city || x.city, state: geo.state || x.state, pincode: geo.pincode || x.pincode })); }} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-3">{input('shopAddress', 'Shop address')}</div>
        {input('city', 'City')}{input('state', 'State')}{input('pincode', 'Pincode')}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[['shopImage', 'Shop photo'], ['qrPhonePe', 'PhonePe QR'], ['qrGPay', 'Google Pay QR']].map(([k, l]) => (
          <div key={k}><p className="mb-1 text-xs font-semibold">{l} (optional)</p><ImagePicker file={files[k]} onChange={(v) => setFiles((x) => ({ ...x, [k]: v }))} /></div>
        ))}
      </div>
      {error && <p role="alert" className="alert alert-error">{error}</p>}
      <div className="flex gap-2"><button className="btn" disabled={busy}>{shop ? 'Save changes' : 'Add shop'}</button><button type="button" className="btn-outline" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}
