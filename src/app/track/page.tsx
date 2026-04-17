"use client";
import { useState, useEffect } from 'react';

export default function TrackStatusPage() {
  const [reports, setReports] = useState([]);
  const userId = "USER_ID_FROM_LINE"; // ในอนาคตต้องดึงจาก LIFF context

  useEffect(() => {
    fetch(`/api/report/track?userId=${userId}`)
      .then(res => res.json())
      .then(data => setReports(data.reports));
  }, []);

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'pending': return 'bg-gray-100 text-gray-600';
      case 'processing': return 'bg-blue-100 text-blue-600';
      case 'completed': return 'bg-green-100 text-green-600';
      default: return 'bg-red-100 text-red-600';
    }
  };

  return (
    <div className="max-w-md mx-auto p-4 bg-slate-50 min-h-screen">
      <h1 className="text-xl font-bold mb-6 text-blue-900">รายการแจ้งเหตุของคุณ</h1>
      
      <div className="space-y-4">
        {reports.map((report: any) => (
          <div key={report.id} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
            <div className="flex justify-between items-start mb-3">
              <span className="font-bold text-lg">{report.type}</span>
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusColor(report.status)}`}>
                {report.status === 'pending' ? 'รอรับเรื่อง' : 
                 report.status === 'processing' ? 'กำลังดำเนินการ' : 'เสร็จสิ้น'}
              </span>
            </div>
            
            <p className="text-gray-600 text-sm mb-4">{report.description}</p>
            
            {/* Timeline อัปเดต */}
            <div className="border-l-2 border-blue-200 pl-4 py-1">
              <p className="text-[10px] text-gray-400 uppercase font-bold">ความคืบหน้าล่าสุด</p>
              <p className="text-sm font-bold text-blue-800">
                {report.updateNote || "รอเจ้าหน้าที่ตรวจสอบรายการ"}
              </p>
              <p className="text-[10px] text-gray-400">
                อัปเดตเมื่อ: {new Date(report.updatedAt).toLocaleString('th-TH')}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}