"use client";
import { useState, useEffect } from 'react';

export default function AdminTasksPage() {
  const [tasks, setTasks] = useState([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchTasks = async () => {
    const res = await fetch('/api/admin/reports');
    const result = await res.json();
    if (result.success) setTasks(result.data);
    setLoading(false);
  };

  useEffect(() => { fetchTasks(); }, []);

  // คำนวณสถิติ
  const stats = {
    total: tasks.length,
    pending: tasks.filter((t: any) => t.status === 'pending').length,
    processing: tasks.filter((t: any) => t.status === 'processing').length,
    completed: tasks.filter((t: any) => t.status === 'completed').length,
  };

  // กรองข้อมูล
  const filteredTasks = filterStatus === "all" 
    ? tasks 
    : tasks.filter((t: any) => t.status === filterStatus);

  const handleUpdateStatus = async (id: string, status: string) => {
    const note = prompt("ระบุหมายเหตุการอัปเดต (จะส่งเข้า LINE ชาวบ้าน):", 
      status === 'processing' ? 'รับเรื่องแล้ว กำลังส่งทีมเข้าตรวจสอบ' : 'ดำเนินการแก้ไขเรียบร้อย');
    
    if (note === null) return;

    const res = await fetch('/api/admin/report/update', {
      method: 'PATCH',
      body: JSON.stringify({ reportId: id, status, updateNote: note })
    });

    if (res.ok) {
      fetchTasks();
    }
  };

  if (loading) return <div className="p-8 text-center font-bold text-gray-400">กำลังโหลดข้อมูล...</div>;

  return (
    <div className="p-4 md:p-8 bg-slate-50 min-h-screen font-sans">
      
      {/* 🔝 1. สรุปสถิติ (Stats Cards) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard title="ทั้งหมด" count={stats.total} color="text-gray-600" bg="bg-white" />
        <StatCard title="รอดำเนินการ" count={stats.pending} color="text-amber-600" bg="bg-amber-50" />
        <StatCard title="กำลังทำ" count={stats.processing} color="text-blue-600" bg="bg-blue-50" />
        <StatCard title="เสร็จสิ้น" count={stats.completed} color="text-green-600" bg="bg-green-50" />
      </div>

      <div className="bg-white rounded-[2rem] shadow-xl border border-gray-100 overflow-hidden">
        
        {/* 🔍 2. แถบตัวกรองสถานะ */}
        <div className="px-6 py-4 border-b border-gray-100 flex flex-col md:flex-row justify-between items-center bg-gray-50/50 gap-4">
          <div className="flex gap-2">
            {['all', 'pending', 'processing', 'completed'].map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase transition-all ${
                  filterStatus === s ? 'bg-[#0d2b5e] text-white shadow-md' : 'bg-white text-gray-400 border border-gray-200 hover:border-blue-300'
                }`}
              >
                {s === 'all' ? 'ทั้งหมด' : s === 'pending' ? 'รอดำเนินการ' : s === 'processing' ? 'กำลังทำ' : 'เสร็จแล้ว'}
              </button>
            ))}
          </div>
          <button onClick={fetchTasks} className="text-[10px] font-black text-blue-600 hover:underline underline-offset-4">🔄 รีเฟรชข้อมูลล่าสุด</button>
        </div>

        {/* 📑 3. ตารางข้อมูล */}
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-[#0d2b5e] text-[10px] font-black uppercase tracking-wider text-blue-100">
              <tr>
                <th className="px-6 py-5">รูปภาพ</th>
                <th className="px-6 py-5">ผู้แจ้ง/เบอร์โทร</th>
                <th className="px-6 py-5">ประเภท/รายละเอียด</th>
                <th className="px-6 py-5">สถานที่</th>
                <th className="px-6 py-5">สถานะ</th>
                <th className="px-6 py-5 text-center">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredTasks.map((task: any) => (
                <tr key={task.id} className="hover:bg-blue-50/20 transition-colors">
                  {/* รูปภาพ */}
                  <td className="px-6 py-4">
                    {task.imageUrl ? (
                      <img 
                        src={task.imageUrl} 
                        className="w-14 h-14 rounded-xl object-cover border cursor-zoom-in hover:scale-110 transition-transform" 
                        onClick={() => window.open(task.imageUrl, '_blank')}
                      />
                    ) : (
                      <div className="w-14 h-14 bg-gray-100 rounded-xl flex items-center justify-center text-[8px] text-gray-400">NO IMG</div>
                    )}
                  </td>

                  {/* ผู้แจ้ง */}
                  <td className="px-6 py-4">
                    <p className="font-bold text-sm text-gray-800">{task.reporterName || 'ไม่ระบุชื่อ'}</p>
                    <a href={`tel:${task.reporterPhone}`} className="text-blue-600 font-bold text-[10px] hover:underline">📞 {task.reporterPhone}</a>
                  </td>

                  {/* ประเภท */}
                  <td className="px-6 py-4">
                    <span className="px-2 py-0.5 bg-red-50 text-red-600 rounded text-[9px] font-black uppercase border border-red-100">{task.type}</span>
                    <p className="text-xs text-gray-500 mt-1 line-clamp-1">{task.description}</p>
                  </td>

                  {/* สถานที่ */}
                  <td className="px-6 py-4">
                    <p className="text-xs font-bold text-gray-700">{task.locationDetails}</p>
                    {task.latitude && (
                      <a 
                        href={`https://www.google.com/maps?q=${task.latitude},${task.longitude}`} 
                        target="_blank"
                        className="text-[9px] text-green-600 font-bold uppercase hover:underline"
                      >📍 เปิดแผนที่นำทาง</a>
                    )}
                  </td>

                  {/* สถานะ */}
                  <td className="px-6 py-4">
                    <span className={`text-[10px] font-black px-3 py-1 rounded-full ${
                      task.status === 'pending' ? 'bg-amber-100 text-amber-700' : 
                      task.status === 'processing' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
                    }`}>
                      {task.status === 'pending' ? 'รอดำเนินการ' : task.status === 'processing' ? 'กำลังทำ' : 'เสร็จแล้ว'}
                    </span>
                  </td>

                  {/* ปุ่มจัดการ */}
                  <td className="px-6 py-4">
                    <div className="flex justify-center gap-2">
                      {task.status === 'pending' && (
                        <button onClick={() => handleUpdateStatus(task.id, 'processing')} className="bg-[#0d2b5e] text-white text-[10px] font-black px-4 py-2 rounded-lg hover:bg-blue-800 transition-colors">รับเรื่อง</button>
                      )}
                      {task.status === 'processing' && (
                        <button onClick={() => handleUpdateStatus(task.id, 'completed')} className="bg-green-600 text-white text-[10px] font-black px-4 py-2 rounded-lg hover:bg-green-700 transition-colors">ปิดงาน</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, count, color, bg }: any) {
  return (
    <div className={`${bg} p-4 rounded-2xl shadow-sm border border-gray-100 transition-transform hover:scale-105`}>
      <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">{title}</p>
      <p className={`text-2xl font-black ${color}`}>{count}</p>
    </div>
  );
}