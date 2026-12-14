import { MapContainer, Marker, Circle, Popup } from 'react-leaflet';
import { bluePin } from './pin.js'; // also sets the default red pin
import MapLayers from './mapLayers.jsx';
import { FREE_KM } from '../lib/delivery.js';

// Shop pin with the free zone (green) and the farthest delivery distance (blue); optional customer pin.
export default function DeliveryMap({ shop, maxKm = 0, me, height = 260 }) {
  const km = Math.max(Number(maxKm) || 0, FREE_KM);
  const zoom = Math.min(16, Math.max(5, Math.round(15 - Math.log2(km))));
  return (
    <div className="relative isolate overflow-hidden rounded-xl border border-ink-100">
      <MapContainer key={`${shop.lat},${shop.lng},${zoom}`} center={[shop.lat, shop.lng]} zoom={zoom} style={{ height }} scrollWheelZoom={false}>
        <MapLayers />
        {Number(maxKm) > FREE_KM && <Circle center={[shop.lat, shop.lng]} radius={km * 1000} pathOptions={{ color: '#2563eb', weight: 2, fillOpacity: 0.06 }} />}
        <Circle center={[shop.lat, shop.lng]} radius={FREE_KM * 1000} pathOptions={{ color: '#16a34a', weight: 2, fillOpacity: 0.15 }} />
        <Marker position={[shop.lat, shop.lng]}><Popup>Shop</Popup></Marker>
        {me?.lat !== undefined && <Marker position={[me.lat, me.lng]} icon={bluePin}><Popup>You</Popup></Marker>}
      </MapContainer>
    </div>
  );
}
