import { useEffect, useRef, useState } from 'react';
import { MapContainer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import MapLayers from './mapLayers.jsx';
import './pin.js';

const INDIA = [22.9734, 78.6569];

function Clicker({ onPick }) { useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) }); return null; }
function Flyer({ target }) {
  const map = useMap();
  useEffect(() => { if (target) map.flyTo(target.pos, Math.max(map.getZoom(), target.zoom), { duration: 0.8 }); }, [target, map]);
  return null;
}

// Reverse geocode via OpenStreetMap Nominatim (free, no key)
export async function reverseGeocode(lat, lng) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${lat}&lon=${lng}`);
    const j = await r.json(); const a = j.address || {};
    return {
      display: j.display_name || '',
      area: a.suburb || a.neighbourhood || a.village || a.town || '',
      city: a.city || a.town || a.village || a.county || a.state_district || '',
      state: a.state || '', pincode: a.postcode || '',
    };
  } catch { return null; }
}

// "20.9042, 74.7749" or a full Google Maps link
export function parseCoords(text) {
  const m = text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
    || text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
    || text.match(/[?&](?:q|query|ll)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/i)
    || text.match(/^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/);
  if (!m) return null;
  const lat = +m[1], lng = +m[2];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

// Searches around the part of the map being looked at first, then the rest of India.
async function searchPlaces(q, near) {
  const nom = (extra) => fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=8&q=${encodeURIComponent(q)}${extra}`)
    .then((r) => r.json()).then((list) => list.map((h) => ({ lat: +h.lat, lng: +h.lon, label: h.display_name }))).catch(() => []);
  const photon = fetch(`https://photon.komoot.io/api/?limit=8&bbox=68,6,98,36&q=${encodeURIComponent(q)}${near ? `&lat=${near.lat}&lon=${near.lng}` : ''}`)
    .then((r) => r.json()).then((j) => j.features.map((f) => ({
      lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0],
      label: [f.properties.name, f.properties.street, f.properties.district, f.properties.city, f.properties.state].filter(Boolean).join(', '),
    }))).catch(() => []);
  const box = near ? `&viewbox=${near.lng - 0.15},${near.lat + 0.15},${near.lng + 0.15},${near.lat - 0.15}&bounded=1` : '';
  const [local, fuzzy, anywhere] = await Promise.all([near ? nom(box) : [], photon, nom('')]);
  const seen = new Set();
  return [...local, ...fuzzy, ...anywhere].filter((h) => {
    const key = `${h.lat.toFixed(4)},${h.lng.toFixed(4)}`;
    return !seen.has(key) && seen.add(key);
  }).slice(0, 10);
}

// remembers where the map is looking, so search can prefer that area
function Watch({ view }) {
  const map = useMapEvents({ moveend: () => { view.current = map.getZoom() >= 11 ? map.getCenter() : null; } });
  return null;
}

export default function MapPicker({ value, onChange, error, label = 'Select location on map' }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [target, setTarget] = useState(value?.lat ? { pos: [value.lat, value.lng], zoom: 17 } : null);
  const [accuracy, setAccuracy] = useState(null);
  const latest = useRef(0);
  const view = useRef(value?.lat ? { lat: value.lat, lng: value.lng } : null);
  const pos = value?.lat ? [value.lat, value.lng] : null;

  // Pin appears immediately; the address is filled in afterwards
  const pick = async (lat, lng, { fly = false, acc = null } = {}) => {
    const id = ++latest.current;
    setAccuracy(acc);
    if (fly) setTarget({ pos: [lat, lng], zoom: 17 });
    onChange({ lat, lng }, null);
    setNote('Pin set. Fetching address…');
    const geo = await reverseGeocode(lat, lng);
    if (id !== latest.current) return;
    if (geo) onChange({ lat, lng }, geo);
    setNote(acc && acc > 100
      ? `Pin set, but your device location is only accurate to about ${Math.round(acc)} m. Drag the pin to the exact spot.`
      : 'Pin set ✓ Drag it or click the map to adjust.');
  };

  const search = async (e) => {
    e.preventDefault(); if (!q.trim()) return;
    setResults([]);
    const c = parseCoords(q);
    if (c) return pick(c.lat, c.lng, { fly: true });
    if (/goo\.gl/.test(q)) return setNote('Short links cannot be read. Open that link in your browser, then copy the long address from the address bar and paste it here.');
    setBusy(true);
    try {
      const hits = await searchPlaces(q, view.current);
      setResults(hits);
      setNote(hits.length ? 'Choose a result, then tap the exact spot on the map.' : 'Not on this free map. Find it with the Google Maps button below, or zoom in and tap your exact spot.');
    } catch { setNote('Search failed. Zoom in and click on the map instead.'); }
    setBusy(false);
  };
  const choose = (h) => { setResults([]); pick(h.lat, h.lng, { fly: true }); };

  const locate = () => {
    if (!navigator.geolocation) return setNote('Geolocation is not supported by your browser.');
    setNote('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      (p) => pick(p.coords.latitude, p.coords.longitude, { fly: true, acc: p.coords.accuracy }),
      (err) => setNote(err.code === 1 ? 'Location permission is blocked. Allow it from the address bar, or pin on the map.' : 'Could not get your location. Pin it on the map instead.'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium text-gray-700">{label} <span className="text-red-500">*</span></legend>
      <button type="button" onClick={locate} className="btn mb-2 w-full">📍 Use my current location</button>
      <div className="flex gap-2">
        <input className="input" placeholder="Search area, road, landmark — or paste Google Maps link" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && search(e)} aria-label="Search a place or paste a map link" />
        <button type="button" onClick={search} disabled={busy} className="btn-outline">{busy ? '…' : 'Search'}</button>
      </div>
      <p className="mt-1 text-xs text-ink-500">
        Shop not found? <a className="font-semibold text-brand-600 underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/${encodeURIComponent(q || 'kirana store')}`}>Find it on Google Maps</a>, tap Share → copy link, then paste it in the box above and press Search.
      </p>
      {results.length > 0 && (
        <ul className="mt-2 max-h-48 overflow-auto rounded-xl border border-ink-300 bg-white text-sm">
          {results.map((h, i) => <li key={i} className="border-b border-ink-100 last:border-0"><button type="button" className="w-full px-3 py-2 text-left hover:bg-brand-50" onClick={() => choose(h)}>📍 {h.label}</button></li>)}
        </ul>
      )}
      <p className="my-2 text-xs font-medium text-ink-700" role="status">{note || '👆 Or just zoom in and click your exact spot on the map to drop a pin.'}</p>
      <div className={`relative isolate overflow-hidden rounded-xl border ${error ? 'border-red-500' : 'border-ink-300'}`}>
        <MapContainer center={pos || INDIA} zoom={pos ? 17 : 5} style={{ height: 360, cursor: 'crosshair' }} scrollWheelZoom>
          <MapLayers onPick={(lat, lng) => pick(lat, lng)} />
          <Watch view={view} />
          <Clicker onPick={(lat, lng) => pick(lat, lng)} />
          <Flyer target={target} />
          {pos && <Marker position={pos} draggable eventHandlers={{ dragend: (e) => { const p = e.target.getLatLng(); pick(p.lat, p.lng); } }} />}
          {pos && accuracy > 30 && <Circle center={pos} radius={accuracy} pathOptions={{ color: '#f05a28', weight: 1, interactive: false }} />}
        </MapContainer>
      </div>
      {pos && <p className="mt-1 text-xs text-ink-500">Pinned: {value.lat.toFixed(5)}, {value.lng.toFixed(5)}</p>}
      {error && <p className="err" role="alert">{error}</p>}
    </fieldset>
  );
}
