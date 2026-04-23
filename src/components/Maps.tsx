"use client";

import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// ✨ แก้ปัญหาไอคอนหมุดแผนที่ (Marker) ไม่แสดงผลใน Next.js
const customIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

export default function Map() {
  // พิกัดศูนย์ OTOP จังหวัดอุบลราชธานี
  const centerPosition: [number, number] = [15.2443, 104.8475]; 

  return (
    <MapContainer 
      center={centerPosition} 
      zoom={13} 
      scrollWheelZoom={true} 
      className="w-full h-full rounded-2xl z-0"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      
      {/* หมุดสถานีวัดฝุ่น */}
      <Marker position={centerPosition} icon={customIcon}>
        <Popup>
          <div className="text-center font-sans">
            <p className="font-bold text-lg text-blue-600 mb-1">📍 สถานีวัดฝุ่น</p>
            <p className="text-sm text-gray-600">ศูนย์แสดงและจำหน่ายสินค้า OTOP</p>
            <p className="text-xs text-gray-400 mt-2">จ.อุบลราชธานี</p>
          </div>
        </Popup>
      </Marker>
    </MapContainer>
  );
}