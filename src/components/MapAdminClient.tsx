"use client";

import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// ✨ สร้างไอคอนหมุดด้วย Tailwind (แก้ปัญหาหมุดหาย/แผนที่ค้าง 100%)
const customAlertIcon = new L.DivIcon({
  className: 'bg-transparent border-0',
  html: `<div style="display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; background-color: #ef4444; border-radius: 50%; border: 3px solid white; box-shadow: 0 4px 6px rgba(0,0,0,0.3); font-size: 20px;">🚨</div>`,
  iconSize: [40, 40],
  iconAnchor: [20, 40],
  popupAnchor: [0, -40]
});

export default function MapAdminClient({ 
  reports, 
  centerPosition, 
  broadcastTarget, 
  broadcastRadius, 
  onStartBroadcast 
}: any) {
  return (
    <MapContainer 
      center={centerPosition} 
      zoom={11} 
      style={{ height: '100%', width: '100%', zIndex: 0 }} 
    >
      <TileLayer 
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" 
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      
      {reports.map((report: any) => {
        // ถ้าไม่มีพิกัด ให้ข้ามไป (ป้องกันแผนที่พัง)
        if (!report.latitude || !report.longitude) return null;
        
        const isSelected = broadcastTarget?.id === report.id;

        return (
          <div key={report.id}>
            <Marker position={[report.latitude, report.longitude]} icon={customAlertIcon}>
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