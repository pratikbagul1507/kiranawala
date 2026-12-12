import { LayersControl, TileLayer } from 'react-leaflet';

// Street map + satellite view (satellite makes it easy to spot your own building)
export default function MapLayers() {
  return (
    <LayersControl position="topright">
      <LayersControl.BaseLayer checked name="Map">
        <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
      </LayersControl.BaseLayer>
      <LayersControl.BaseLayer name="Satellite">
        <TileLayer attribution="Imagery &copy; Esri" url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" maxZoom={19} maxNativeZoom={18} />
      </LayersControl.BaseLayer>
    </LayersControl>
  );
}
