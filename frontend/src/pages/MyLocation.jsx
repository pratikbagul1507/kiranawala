import { useState } from 'react';
import Seo from '../components/Seo.jsx';
import MapPicker from '../components/MapPicker.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';

// Owner: move the shop pin. Customer: move the home / delivery pin.
export default function MyLocation() {
  const { user, refresh } = useAuth();
  const owner = user.role === 'owner';
  const current = owner ? user.shop : user;
  const [loc, setLoc] = useState(current.location || null);
  const [f, setF] = useState({ address: current.address || '', area: current.area || '', city: current.city || '', state: current.state || '', pincode: current.pincode || '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setMsg(null); };

  const save = async (e) => {
    e.preventDefault();
    if (!loc) return setMsg({ ok: false, text: 'Please pin your location on the map' });
    if (!f.address.trim()) return setMsg({ ok: false, text: 'Address is required' });
    setBusy(true);
    try {
      await api('/auth/location', { method: 'PUT', body: { ...f, lat: loc.lat, lng: loc.lng } });
      await refresh();
      setMsg({ ok: true, text: 'Location saved ✓' });
    } catch (err) { setMsg({ ok: false, text: err.message }); }
    setBusy(false);
  };

  return (
    <section className="mx-auto max-w-2xl px-4 py-8" aria-labelledby="loc-t">
      <Seo title={owner ? 'Shop location' : 'My location'} noindex />
      <h1 id="loc-t" className="text-2xl font-bold">{owner ? 'Shop location' : 'My delivery location'}</h1>
      <p className="mt-1 text-sm text-ink-500">{owner ? 'Customers see this pin on your shop page.' : 'Used to show nearby shops and to deliver your orders.'}</p>
      <form onSubmit={save} noValidate className="card mt-4 space-y-4 p-5">
        <MapPicker label="Pin on map" value={loc}
          onChange={(p, geo) => {
            setLoc(p); setMsg(null);
            if (geo) setF((x) => ({ address: geo.display || x.address, area: geo.area, city: geo.city || x.city, state: geo.state || x.state, pincode: geo.pincode || x.pincode }));
          }} />
        <label className="block text-sm font-medium">Address (add shop / house number)
          <textarea rows={2} className="input mt-1" value={f.address} onChange={set('address')} />
        </label>
        {owner && (
          <div className="grid gap-3 sm:grid-cols-3">
            {[['city', 'City'], ['state', 'State'], ['pincode', 'Pincode']].map(([k, l]) => <label key={k} className="block text-sm font-medium">{l}<input className="input mt-1" value={f[k]} onChange={set(k)} /></label>)}
          </div>
        )}
        {msg && <p role="status" className={`rounded-lg p-3 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? 'Saving…' : 'Save location'}</button>
      </form>
    </section>
  );
}
