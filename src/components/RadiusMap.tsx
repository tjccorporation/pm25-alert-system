"use client";

import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// ไอคอนสีแดงสำหรับจุดแจ้งเหตุ
const reportIcon = L.icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

export default function RadiusMap({ reports }: { reports: any[] }) {
  const centerUbon: [number, number] = [15.2443, 104.8475];

  return (
    <MapContainer center={centerUbon} zoom={13} style={{ height: '100%', width: '100%', zIndex: 0 }}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      
      {reports.map((report) => (
        <Marker 
          key={report.id} 
          position={[report.lat, report.lng]} 
          icon={reportIcon}
        >
          <Popup>
            <div className="font-sans p-1">
              <p className="font-black text-red-600 text-sm">🚨 {report.type}</p>
              <p className="text-xs text-gray-700 mt-1"><b>รายละเอียด:</b> {report.description}</p>
              <p className="text-[10px] text-gray-400 mt-2 italic">📌 {report.locationDetails}</p>
              <button className="w-full mt-2 bg-blue-600 text-white text-[10px] py-1 rounded-lg">
                ดูรายละเอียด/จัดการ
              </button>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}