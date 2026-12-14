import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Our own map pin, drawn in SVG. Leaflet's default image marker breaks in production builds.
const pin = (color) => L.divIcon({
  className: 'map-pin',
  iconSize: [34, 44],
  iconAnchor: [17, 43], // the tip of the pin is the exact spot
  popupAnchor: [0, -38],
  html: `<svg viewBox="0 0 34 44" width="34" height="44" aria-hidden="true"><path d="M17 1C8.2 1 1 8 1 16.7 1 28 17 43 17 43s16-15 16-26.3C33 8 25.8 1 17 1Z" fill="${color}" stroke="#fff" stroke-width="2"/><circle cx="17" cy="16.5" r="6" fill="#fff"/></svg>`,
});

export const redPin = pin('#e53935');
export const bluePin = pin('#2563eb');
L.Marker.prototype.options.icon = redPin;
