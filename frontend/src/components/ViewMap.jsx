import { MapContainer, Marker, Popup } from 'react-leaflet';
import './MapPicker.jsx'; // sets up the marker icons
import MapLayers from './mapLayers.jsx';

export default function ViewMap({ points, height = 260 }) {
  const first = points[0];
  return (
    <div className="relative isolate overflow-hidden rounded-xl border border-ink-100">
      <MapContainer key={`${first.lat},${first.lng}`} center={[first.lat, first.lng]} zoom={16} style={{ height }} scrollWheelZoom={false}>
        <MapLayers />
        {points.map((p) => <Marker key={p.label} position={[p.lat, p.lng]}><Popup>{p.label}</Popup></Marker>)}
      </MapContainer>
    </div>
  );
}
