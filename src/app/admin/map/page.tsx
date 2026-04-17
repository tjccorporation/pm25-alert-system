"use client";

import { useState } from 'react';
import dynamic from 'next/dynamic';
import 'leaflet/dist/leaflet.css';

// 1. นำเข้าเฉพาะ Components ผ่าน dynamic (เพื่อป้องกัน Window is not defined)
const MapContainer = dynamic(() => import('react-leaflet').then(m => m.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then(m => m.TileLayer), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then(m => m.Marker), { ssr: false });
const Circle = dynamic(() => import('react-leaflet').then(m => m.Circle), { ssr: false });

// 2. นำเข้า Hook ตรงๆ (ห้ามใช้ dynamic หุ้ม)
import { useMapEvents } from 'react-leaflet/hooks';

export default function AdminMapPage() {
  const [targetPoint, setTargetPoint] = useState<[number, number] | null>(null);
  const [radius, setRadius] = useState(1000); // เริ่มต้น 1 กิโลเมตร
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // 3. สร้าง Component ย่อยเพื่อจัดการ Event ภายในแผนที่
  function MapClickHandler() {
    useMapEvents({
      click(e) {
        setTargetPoint([e.latlng.lat, e.latlng.lng]);
      },
    });
    return null;
  }

  const handleBroadcast = async () => {
    if (!targetPoint || !message) return alert("กรุณาเลือกพื้นที่และพิมพ์ข้อความ");
    
    setLoading(true);
    const res = await fetch('/api/admin/broadcast-radius', {
      method: 'POST',
      body: JSON.stringify({
        lat: targetPoint[0],
        lng: targetPoint[1],
        radius,
        message,
        category: "แจ้งเหตุชุมชน"
      })
    });
    const result = await res.json();
    setLoading(false);
    alert(result.message);
  };

  return (
    <div className="flex flex-col h-screen bg-gray-100">
      <div className="bg-[#0d2b5e] p-4 text-white shadow-md">
        <h1 className="text-xl font-bold italic">📡 ระบบส่งแจ้งเตือนตามรัศมี (ยโสธร)</h1>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar ควบคุม */}
        <div className="w-80 bg-white p-6 shadow-lg z-[1000] flex flex-col gap-4">
          <div>
            <label className="block text-sm font-bold mb-2">1. เลือกพิกัด</label>
            <p className="text-xs text-gray-500 italic">คลิกบนแผนที่เพื่อปักจุดศูนย์กลาง</p>
            {targetPoint && <p className="text-xs font-mono bg-blue-50 p-2 mt-1 rounded text-blue-700">{targetPoint[0].toFixed(4)}, {targetPoint[1].toFixed(4)}</p>}
          </div>

          <div>
            <label className="block text-sm font-bold mb-2">2. ปรับรัศมี (เมตร)</label>
            <input type="range" min="100" max="5000" step="100" value={radius} onChange={(e) => setRadius(parseInt(e.target.value))} className="w-full" />
            <p className="text-right text-xs font-bold text-blue-600">{radius} เมตร</p>
          </div>

          <div>
            <label className="block text-sm font-bold mb-2">3. ข้อความแจ้งเตือน</label>
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} className="w-full border rounded-lg p-2 text-sm h-32" placeholder="เช่น น้ำไม่ไหล ซอย 5 เป็นเวลา 3 ชม." />
          </div>

          <button onClick={handleBroadcast} disabled={loading} className={`w-full py-3 rounded-xl font-bold text-white shadow-lg ${loading ? 'bg-gray-400' : 'bg-red-600 hover:bg-red-700'}`}>
            {loading ? "กำลังส่ง..." : "🚀 ยืนยันการส่ง LINE"}
          </button>
        </div>

        {/* แผนที่ */}
        <div className="flex-1 relative">
          <MapContainer center={[15.7922, 104.1453]} zoom={13} style={{ height: '100%', width: '100%' }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <MapClickHandler />
            {targetPoint && (
              <>
                <Circle center={targetPoint} radius={radius} pathOptions={{ color: 'red', fillColor: 'red', fillOpacity: 0.2 }} />
                <Marker position={targetPoint} />
              </>
            )}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}