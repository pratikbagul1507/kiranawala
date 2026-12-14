import { LayerGroup, LayersControl, TileLayer } from 'react-leaflet';
import PlacesLayer from './PlacesLayer.jsx';

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const esri = (name) => `${ESRI}/${name}/MapServer/tile/{z}/{y}/{x}`;

// Street maps + satellite with road/area names, and the named places of the visible area on top.
export default function MapLayers({ onPick }) {
  return (
    <>
      <LayersControl position="topright">
        <LayersControl.BaseLayer checked name="Map">
          <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer name="Street">
          <TileLayer attribution="Map &copy; Esri" url={esri('World_Street_Map')} maxZoom={19} maxNativeZoom={18} />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer name="Satellite + names">
          <LayerGroup>
            <TileLayer attribution="Imagery &copy; Esri" url={esri('World_Imagery')} maxZoom={19} maxNativeZoom={18} />
            <TileLayer url={esri('Reference/World_Transportation')} maxZoom={19} maxNativeZoom={18} />
            <TileLayer url={esri('Reference/World_Boundaries_and_Places')} maxZoom={19} maxNativeZoom={18} />
          </LayerGroup>
        </LayersControl.BaseLayer>
      </LayersControl>
      <PlacesLayer onPick={onPick} />
    </>
  );
}
