"use client";

import dynamic from 'next/dynamic';
import { useState, useEffect } from 'react';
import Navbar from '../../../components/Navbar';
import 'leaflet/dist/leaflet.css';

// โหลดแผนที่แบบ Dynamic (Client-side only) ปิด SSR เพื่อแก้ Hydration Error
const MapContainer = dynamic(() => import('react-leaflet').then(mod => mod.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then(mod => mod.TileLayer), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then(mod => mod.Marker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then(mod => mod.Popup), { ssr: false });
const Circle = dynamic(() => import('react-leaflet').then(mod => mod.Circle), { ssr: false });

export default function AdminMapPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [isMounted, setIsMounted] = useState(false); // ✨ State สำหรับกันแผนที่พัง
  
  // พิกัดศูนย์กลาง (อุบลราชธานี)
  const centerPosition: [number, number] = [15.2291, 104.8571];

  // ✨ State สำหรับแผงควบคุมแจ้งเตือน
  const [broadcastTarget, setBroadcastTarget] = useState<any>(null);
  const [broadcastRadius, setBroadcastRadius] = useState(2000); 
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [isBroadcasting, setIsBroadcasting] = useState(false);

  // ตัวเลือกปุ่มกดขนาดวงกลม
  const radiusOptions = [
    { label: '1 กม.', value: 1000 },
    { label: '2 กม.', value: 2000 },
    { label: '5 กม.', value: 5000 },
    { label: '10 กม.', value: 10000 },
  ];

  useEffect(() => {
    setIsMounted(true); // บอกว่าเว็บโหลดเสร็จแล้ว ค่อยวาดแผนที่

    // แก้ไอคอนหมุดของ Leaflet
    import('leaflet').then((L) => {
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
      });
    });

    const fetchReports = async () => {
      try {
        const res = await fetch('/api/admin/reports'); // ดึงข้อมูลเฉพาะที่มีพิกัด
        const result = await res.json();
        if (result.success) setReports(result.data);
      } catch (e) {
        console.error(e);
      }
    };
    fetchReports();
  }, []);

  // ฟังก์ชันเริ่มแจ้งเตือน
  const startBroadcastMode = (report: any) => {
    setBroadcastTarget(report);
    setBroadcastRadius(2000); 
    setBroadcastMessage(`🚨 ด่วน! แจ้งเตือนเหตุ: ${report.type}\nบริเวณ: ${report.locationDetails}\n\nโปรดหลีกเลี่ยงพื้นที่และสวมหน้ากากอนามัย`);
  };

  const handleBroadcast = async () => {
    if (!broadcastTarget) return;
    setIsBroadcasting(true);
    
    try {
      const res = await fetch('/api/admin/broadcast-local', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: broadcastTarget.latitude,
          longitude: broadcastTarget.longitude,
          radiusMeters: broadcastRadius,
          message: broadcastMessage
        })
      });
      
      const data = await res.json();
      if (data.success) {
        alert(`✅ ส่งแจ้งเตือนสำเร็จ!\nส่งถึงประชาชนในพื้นที่จำนวน: ${data.count} คน`);
        setBroadcastTarget(null); 
      } else {
        alert(`❌ ผิดพลาด: ${data.error}`);
      }
    } catch (error) {
      alert('❌ เกิดข้อผิดพลาดในการส่งแจ้งเตือน');
    } finally {
      setIsBroadcasting(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      
      <div className="flex-1 max-w-[1600px] w-full mx-auto px-4 py-6 flex flex-col">
        <header className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-800 flex items-center gap-2">
              🗺️ ระบบแจ้งเตือนภัยพิบัติระดับพื้นที่ (Geofencing)
            </h1>
            <p className="text-slate-500 text-sm">คลิกที่หมุดเหตุการณ์ เลือกขนาดรัศมีวงกลม แล้วส่ง LINE แจ้งเตือนชาวบ้านทันที</p>
          </div>
          
          <div className="flex gap-4">
            <div className="bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm flex items-center gap-2">
              <span className="w-3 h-3 bg-red-500 rounded-full animate-ping"></span>
              <span className="text-sm font-bold text-slate-700">{reports.length} เหตุการณ์บนแผนที่</span>
            </div>
          </div>
        </header>

        {/* 🗺️ ตัวแผนที่หลัก (ปรับให้เต็มจอ ไม่มีรายการด้านซ้ายแล้ว) */}
        <div className="flex-1 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden relative z-0 min-h-[70vh]">
          
          {/* ✨ แผงควบคุมแจ้งเตือน จะโผล่มาเมื่อคลิกเลือกหมุด */}
          {broadcastTarget && (
            <div className="absolute top-4 right-4 z-[1000] w-[340px] bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-red-100 overflow-hidden animate-in slide-in-from-right-8 duration-300">
              <div className="bg-gradient-to-r from-red-500 to-rose-600 text-white px-4 py-3 font-bold flex justify-between items-center shadow-md">
                <span className="flex items-center gap-2"><span>📢</span> ระบุรัศมีการแจ้งเตือน</span>
                <button onClick={() => setBroadcastTarget(null)} className="hover:bg-white/20 rounded-full p-1 transition-colors">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              
              <div className="p-4 space-y-4">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <p className="font-bold text-sm text-slate-800 truncate">{broadcastTarget.type}</p>
                  <p className="text-xs text-slate-500 truncate mt-1">📍 {broadcastTarget.locationDetails}</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">เลือกขนาดวงกลม (รัศมี)</label>
                  <div className="grid grid-cols-4 gap-2">
                    {radiusOptions.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setBroadcastRadius(opt.value)}
                        className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                          broadcastRadius === opt.value 
                            ? 'bg-red-50 border-red-500 text-red-700 shadow-sm scale-105' 
                            : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">ข้อความที่จะส่ง (LINE)</label>
                  <textarea 
                    rows={4}
                    value={broadcastMessage} 
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-red-400 resize-none"
                  />
                </div>

                <button 
                  onClick={handleBroadcast} 
                  disabled={isBroadcasting} 
                  className="w-full bg-gradient-to-r from-red-500 to-rose-600 text-white font-bold py-3.5 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
                >
                  {isBroadcasting ? 'กำลังส่ง...' : '🚀 กดยืนยันเพื่อแจ้งเตือน'}
                </button>
              </div>
            </div>
          )}

          {/* เรนเดอร์แผนที่เมื่อ Component โหลดเสร็จเท่านั้น ป้องกัน Error */}
          {isMounted ? (
            <MapContainer 
              center={centerPosition} 
              zoom={11} 
              style={{ height: '70vh', minHeight: '100%', width: '100%', zIndex: 0 }}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />
              
              {reports.map((report) => {
                // ข้ามถ้าไม่มีพิกัด กันแผนที่บั๊ก
                if (!report.latitude || !report.longitude) return null;
                
                const isSelected = broadcastTarget?.id === report.id;

                return (
                  <div key={report.id}>
                    {/* ปักหมุดเหตุการณ์ */}
                    <Marker position={[report.latitude, report.longitude]}>
                      <Popup>
                        <div className="p-1 min-w-[200px]">
                          <p className="font-bold text-red-600 text-sm mb-1">{report.type}</p>
                          <p className="text-xs text-slate-600 mb-2">{report.description}</p>
                          <div className="py-2 my-2 border-y border-slate-100">
                            <p className="text-[10px] font-bold text-slate-400">📍 สถานที่: {report.locationDetails}</p>
                          </div>
                          
                          {/* ✨ ปุ่มเลือกทำวงกลมแจ้งเตือน */}
                          <button 
                            onClick={() => startBroadcastMode(report)}
                            className="w-full bg-blue-100 hover:bg-blue-200 text-blue-700 font-bold text-xs py-2 rounded-lg transition-colors border border-blue-200"
                          >
                            📍 เลือกจุดนี้เพื่อแจ้งเตือนพื้นที่
                          </button>
                        </div>
                      </Popup>
                    </Marker>
                    
                    {/* วาดวงกลมรัศมี */}
                    {isSelected ? (
                      <Circle 
                        center={[report.latitude, report.longitude]}
                        radius={broadcastRadius} // ขยาย/หด ตามปุ่มที่เลือก
                        pathOptions={{ color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.2, weight: 2, dashArray: '5, 5' }}
                      />
                    ) : (
                      <Circle 
                        center={[report.latitude, report.longitude]}
                        radius={300} // วงเล็กๆ ให้รู้ว่ามีเหตุเกิด
                        pathOptions={{ color: '#94a3b8', fillColor: '#94a3b8', fillOpacity: 0.1, weight: 1 }}
                      />
                    )}
                  </div>
                );
              })}
            </MapContainer>
          ) : (
             <div className="flex w-full h-full min-h-[70vh] items-center justify-center bg-slate-100">
               <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
             </div>
          )}
        </div>
      </div>
    </main>
  );
}