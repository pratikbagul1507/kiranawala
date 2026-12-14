import { useEffect, useRef, useState } from 'react';
import { CircleMarker, Tooltip, useMap, useMapEvents } from 'react-leaflet';

// Named places (shops, hospitals, schools, temples, banks...) around the visible area.
// Data: OpenStreetMap, through the free Photon service.
const KINDS = new Set(['shop', 'amenity', 'office', 'tourism', 'healthcare', 'leisure', 'craft', 'historic', 'building', 'railway', 'man_made']);
const MIN_ZOOM = 15;
const cache = new Map();

async function fetchPlaces({ lat, lng }, radiusKm, signal) {
  const url = `https://photon.komoot.io/reverse?lat=${lat.toFixed(4)}&lon=${lng.toFixed(4)}&radius=${radiusKm}&limit=200`;
  if (cache.has(url)) return cache.get(url);
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error('places unavailable');
  const list = (await r.json()).features
    .filter((x) => x.properties.name && KINDS.has(x.properties.osm_key))
    .map((x) => ({ id: `${x.properties.osm_type}${x.properties.osm_id}`, name: x.properties.name, lat: x.geometry.coordinates[1], lng: x.geometry.coordinates[0] }));
  const unique = [...new Map(list.map((p) => [p.id, p])).values()];
  cache.set(url, unique);
  return unique;
}

// onPick (optional): called when a place is tapped, so it can be chosen as the location
export default function PlacesLayer({ onPick }) {
  const map = useMap();
  const [places, setPlaces] = useState([]);
  const [zoom, setZoom] = useState(map.getZoom());
  const [status, setStatus] = useState(''); // '' | loading | failed
  const timer = useRef(null);
  const request = useRef(null);

  const load = () => {
    setZoom(map.getZoom());
    clearTimeout(timer.current);
    if (map.getZoom() < MIN_ZOOM) { setPlaces([]); return; }
    timer.current = setTimeout(async () => { // wait until the map stops moving
      request.current?.abort();
      request.current = new AbortController();
      const { signal } = request.current;
      const centre = map.getCenter();
      const radius = Math.max(0.3, +(centre.distanceTo(map.getBounds().getNorthEast()) / 1000).toFixed(1)); // km to the corner
      setStatus('loading');
      try { setPlaces(await fetchPlaces(centre, radius, signal)); setStatus(''); }
      catch { if (!signal.aborted) setStatus('failed'); }
    }, 700);
  };
  useMapEvents({ moveend: load });
  useEffect(() => { load(); return () => { clearTimeout(timer.current); request.current?.abort(); }; }, []);

  return (
    <>
      {zoom >= MIN_ZOOM && places.map((p) => (
        <CircleMarker key={`${p.id}-${zoom >= 17}`} center={[p.lat, p.lng]} radius={5} bubblingMouseEvents={false}
          pathOptions={{ color: '#fff', weight: 1.5, fillColor: '#2563eb', fillOpacity: 1 }}
          eventHandlers={onPick ? { click: () => onPick(p.lat, p.lng) } : undefined}>
          <Tooltip direction="top" offset={[0, -4]} permanent={zoom >= 17} className="place-label">{p.name}</Tooltip>
        </CircleMarker>
      ))}
      {(zoom < MIN_ZOOM || status) && (
        <p className="place-status pointer-events-none absolute bottom-2 left-2 z-[500] rounded-md bg-white/95 px-2 py-1 text-xs shadow" role="status">
          {zoom < MIN_ZOOM ? 'Zoom in to see shop and place names' : status === 'loading' ? 'Loading place names…' : 'Place names could not load. Move the map to retry.'}
        </p>
      )}
    </>
  );
}
