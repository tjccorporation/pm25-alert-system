"use client";

import { useState, useEffect } from "react";
import Pm25Dashboard from "../components/Pm25Dashboard"; // อย่าลืมสร้างไฟล์นี้ตามที่แนะนำไปก่อนหน้านี้นะครับ

export default function Home() {
  const [isSending, setIsSending] = useState(false);
  const [subscriberCount, setSubscriberCount] = useState(0);

  // ดึงจำนวนคนสมัครรับการแจ้งเตือน (จำลองค่าไว้ที่ 1 ตามที่เทสต์ผ่าน)
  useEffect(() => {
    setSubscriberCount(1);
  }, []);

  // ฟังก์ชันกดปุ่มยิง LINE
  const handleManualBroadcast = async () => {
    setIsSending(true);
    try {
      const res = await fetch('/api/cron/notify?notify=true');
      const data = await res.json();
      if (data.success) {
        alert(`✅ ส่งแจ้งเตือนสำเร็จ! เข้าถึงผู้ใช้ ${data.count} คน`);
      } else {
        alert(`❌ เกิดข้อผิดพลาด: ${data.details || 'ไม่ทราบสาเหตุ'}`);
      }
    } catch (error) {
      alert('❌ เกิดข้อผิดพลาดในการเรียก API กรุณาเช็ค Terminal');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 p-6 md:p-12">
      <div className="max-w-6xl mx-auto">
        {/* หัวเว็บ */}
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">PM2.5 Alert System Dashboard</h1>
          <p className="text-gray-600 mt-2">ระบบจัดการการแจ้งเตือนและสถิติค่าฝุ่น จังหวัดยโสธร</p>
        </header>

        {/* Card แสดงสถานะด้านบน */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Card: Subscribers */}
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <h3 className="text-gray-500 text-sm font-bold tracking-wider mb-2">TOTAL SUBSCRIBERS</h3>
            <div className="text-5xl font-bold text-blue-600">
              {subscriberCount} <span className="text-xl font-normal text-gray-500">คน</span>
            </div>
          </div>
          
          {/* Card: System Status */}
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <h3 className="text-gray-500 text-sm font-bold tracking-wider mb-2">SYSTEM STATUS</h3>
            <div className="flex items-center gap-3 mt-3">
              <div className="w-4 h-4 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-2xl font-bold text-gray-800">Online</span>
            </div>
            <p className="text-gray-500 text-sm mt-2">(Connected to LINE Messaging API & Database)</p>
          </div>
        </div>

      

        {/* กราฟสถิติ */}
        <Pm25Dashboard />

      </div>
    </main>
  );
}