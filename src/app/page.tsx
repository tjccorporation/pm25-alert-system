"use client";

import { useState, useEffect } from "react";
import Navbar from "../components/Navbar";
import Pm25Dashboard from "../components/Pm25Dashboard";

export default function Home() {
  const [subscriberCount, setSubscriberCount] = useState(0);

  // ดึงจำนวนคนสมัครรับการแจ้งเตือน
  useEffect(() => {
    setSubscriberCount(1);
  }, []);

  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        
        {/* ส่วนแผงควบคุมเจ้าหน้าที่ (เหลือแค่ 2 กล่อง) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 mt-4">
          
        

        </div>

        {/* กราฟสถิติ Dashboard */}
        <Pm25Dashboard />

      </div>
    </main>
  );
}