"use client";

import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css'; // บังคับโหลด CSS แผนที่

// สร้างไอคอนเป็น Emojis จะได้ไม่พังเวลา Next.js หาไฟล์รูปไม่เจอ
const customIcon = new L.DivIcon({
  className: 'custom-icon',
  html: `<div style="font-size: 20px; background: white; border-radius: 50%; border: 3px solid #ef4444; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 6px rgba(0,0,0,0.3);">🚨</div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 36],
  popupAnchor: [0, -36]
});

export default function MapComponent({ reports, centerPosition, broadcastTarget, broadcastRadius, onStartBroadcast }: any) {
  return (
    // ✨ บังคับความสูงขั้นต่ำ 600px ถ้าไม่ใส่ตรงนี้แผนที่จะหายไปเลย!
    <MapContainer 
      center={centerPosition} 
      zoom={11} 
      style={{ height: '70vh', minHeight: '600px', width: '100%', zIndex: 0 }} 
    >
      <TileLayer 
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" 
        attribution='&copy; OpenStreetMap'
      />
      
      {reports.map((report: any) => {
        if (!report.latitude || !report.longitude) return null;
        
        const isSelected = broadcastTarget?.id === report.id;

        return (
          <div key={report.id}>
            <Marker position={[report.latitude, report.longitude]} icon={customIcon}>
              <Popup>
                <div className="p-1 min-w-[200px]">
                  <p className="font-bold text-slate-800 text-sm mb-1">{report.type}</p>
                  <p className="text-xs text-slate-600 mb-2">{report.description || 'ไม่มีรายละเอียด'}</p>
                  
                  <button 
                    onClick={() => onStartBroadcast(report)}
                    className="w-full bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs py-2 mt-2 rounded-lg transition-colors border border-blue-200"
                  >
                    📍 เลือกจุดนี้เพื่อยิงแจ้งเตือน
                  </button>
                </div>
              </Popup>
            </Marker>
            
            {isSelected ? (
              <Circle 
                center={[report.latitude, report.longitude]}
                radius={broadcastRadius}
                pathOptions={{ color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.2, weight: 2, dashArray: '5, 5' }}
              />
            ) : (
              <Circle 
                center={[report.latitude, report.longitude]}
                radius={300}
                pathOptions={{ color: '#94a3b8', fillColor: '#94a3b8', fillOpacity: 0.1, weight: 1 }}
              />
            )}
          </div>
        );
      })}
    </MapContainer>
  );
}