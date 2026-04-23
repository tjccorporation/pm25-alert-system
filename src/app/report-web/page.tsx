"use client";

import { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';

// ฟังก์ชันแปลงเวลาไทย
function formatThaiDate(dateString: string) {
  const d = new Date(dateString);
  return d.toLocaleDateString('th-TH', { 
    year: '2-digit', month: 'short', day: 'numeric', 
    hour: '2-digit', minute: '2-digit' 
  }) + ' น.';
}

export default function ReportWebPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  
  // ✨ State สำหรับเก็บรายการที่แจ้ง และคำค้นหา
  const [reports, setReports] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingReports, setIsLoadingReports] = useState(true);

  const [form, setForm] = useState({
    type: 'เผาขยะ/หญ้า',
    otherTypeDetail: '',
    location: '',
    latitude: null as number | null,
    longitude: null as number | null,
    detail: '',
    name: '',
    phone: '',
    image: null as File | null
  });

  // ✨ ฟังก์ชันดึงประวัติการแจ้ง
  const fetchReports = async () => {
    setIsLoadingReports(true);
    try {
      const res = await fetch('/api/report/list');
      const result = await res.json();
      if (result.success) {
        setReports(result.data);
      }
    } catch (error) {
      console.error("Error fetching reports", error);
    } finally {
      setIsLoadingReports(false);
    }
  };

  // โหลดข้อมูลครั้งแรกที่เข้าเว็บ
  useEffect(() => {
    fetchReports();
  }, []);

  // 🛰️ ฟังก์ชันดึงพิกัด GPS
  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setForm(prev => ({ 
          ...prev, 
          latitude: pos.coords.latitude, 
          longitude: pos.coords.longitude 
        }));
        alert("📍 ดึงพิกัดปัจจุบันเรียบร้อยแล้ว!");
      }, () => {
        alert("❌ ไม่สามารถดึงพิกัดได้ กรุณาเปิด GPS ในมือถือ/เบราว์เซอร์");
      });
    } else {
      alert("❌ อุปกรณ์ของคุณไม่รองรับการดึงพิกัด");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus('idle');

    try {
      const res = await fetch('/api/report/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: form.type,
          otherTypeDetail: form.otherTypeDetail,
          location: form.location,
          latitude: form.latitude,
          longitude: form.longitude,
          detail: form.detail,
          name: form.name,
          phone: form.phone
        })
      });

      if (res.ok) {
        setSubmitStatus('success');
        setForm({ type: 'เผาขยะ/หญ้า', otherTypeDetail: '', location: '', latitude: null, longitude: null, detail: '', name: '', phone: '', image: null }); 
        
        fetchReports(); // ✨ รีเฟรชรายการใหม่หลังจากส่งสำเร็จ!
        
        setTimeout(() => setSubmitStatus('idle'), 5000);
      } else {
        setSubmitStatus('error');
      }
    } catch (error) {
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ✨ ระบบค้นหา (กรองข้อมูลตาม ประเภท, สถานที่, ชื่อ)
  const filteredReports = reports.filter(r => 
    r.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.locationDetails.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (r.reporterName && r.reporterName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar />
      
      <div className="max-w-6xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <h1 className="text-3xl font-black text-slate-800 flex items-center gap-3">
            <span className="text-4xl">🚨</span> แจ้งเบาะแสมลพิษ (Web Form)
          </h1>
          <p className="text-slate-500 mt-2 font-medium">ศูนย์รับเรื่องร้องเรียนปัญหาฝุ่นควัน สำหรับประชาชนทั่วไป</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          
          {/* 📝 ส่วนที่ 1: ฟอร์มแจ้งปัญหา */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4">
                <h2 className="text-white font-bold text-lg">ฟอร์มแจ้งเรื่องร้องเรียน</h2>
              </div>
              
              <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-5">
                
                {submitStatus === 'success' && (
                  <div className="bg-green-50 border-2 border-green-200 text-green-700 p-4 rounded-xl flex items-center gap-3 mb-6 animate-in fade-in duration-300">
                    <span className="text-2xl">✅</span>
                    <div>
                      <p className="font-bold">ส่งข้อมูลสำเร็จ!</p>
                      <p className="text-sm">เจ้าหน้าที่ได้รับเรื่องของท่านแล้ว และจะเร่งดำเนินการตรวจสอบ</p>
                    </div>
                  </div>
                )}

                {submitStatus === 'error' && (
                  <div className="bg-red-50 border-2 border-red-200 text-red-700 p-4 rounded-xl flex items-center gap-3 mb-6">
                    <span className="text-2xl">❌</span>
                    <div>
                      <p className="font-bold">เกิดข้อผิดพลาด</p>
                      <p className="text-sm">ไม่สามารถส่งข้อมูลได้ กรุณาตรวจสอบการเชื่อมต่อ</p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2 space-y-3">
                    <label className="block text-sm font-bold text-slate-700">ประเภทปัญหา <span className="text-red-500">*</span></label>
                    <select 
                      required
                      value={form.type}
                      onChange={(e) => setForm({...form, type: e.target.value})}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                    >
                      <option value="เผาขยะ/หญ้า">🔥 แอบเผาขยะ / เผาหญ้า / เผาป่า</option>
                      <option value="ควันโรงงาน">🏭 ควันดำจากโรงงาน / สถานประกอบการ</option>
                      <option value="ควันรถยนต์">🚗 ควันดำจากยานพาหนะ</option>
                      <option value="ฝุ่นก่อสร้าง">🏗️ ฝุ่นละอองจากการก่อสร้าง</option>
                      <option value="อื่นๆ">อื่นๆ (โปรดระบุ)</option>
                    </select>

                    {form.type === 'อื่นๆ' && (
                      <input 
                        type="text" required placeholder="โปรดระบุประเภทปัญหา..."
                        value={form.otherTypeDetail} onChange={(e) => setForm({...form, otherTypeDetail: e.target.value})}
                        className="w-full border border-yellow-300 rounded-xl px-4 py-3 bg-yellow-50 focus:bg-white focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 outline-none transition-all"
                      />
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">สถานที่เกิดเหตุ <span className="text-red-500">*</span></label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input 
                        type="text" required placeholder="เช่น ซอย... ถนน... ใกล้วัด..."
                        value={form.location} onChange={(e) => setForm({...form, location: e.target.value})}
                        className="flex-1 border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                      />
                      <button 
                        type="button" onClick={getLocation}
                        className="bg-indigo-50 text-indigo-700 border border-indigo-200 px-4 py-3 rounded-xl font-bold hover:bg-indigo-100 transition-colors flex items-center justify-center gap-2"
                      >
                        📍 ดึง GPS
                      </button>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">แนบรูปภาพ <span className="text-slate-400 font-normal">(ไม่บังคับ)</span></label>
                    <input 
                      type="file" accept="image/*"
                      onChange={(e) => setForm({...form, image: e.target.files ? e.target.files[0] : null})}
                      className="w-full text-sm text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer border border-slate-200 rounded-xl"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">รายละเอียดเพิ่มเติม</label>
                    <textarea 
                      rows={4} placeholder="อธิบายลักษณะปัญหาที่พบเห็น..."
                      value={form.detail} onChange={(e) => setForm({...form, detail: e.target.value})}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none resize-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">ชื่อผู้แจ้ง <span className="text-slate-400 font-normal">(ไม่บังคับ)</span></label>
                    <input 
                      type="text" placeholder="ชื่อ - นามสกุล"
                      value={form.name} onChange={(e) => setForm({...form, name: e.target.value})}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">เบอร์ติดต่อ <span className="text-slate-400 font-normal">(ไม่บังคับ)</span></label>
                    <input 
                      type="tel" placeholder="08X-XXX-XXXX"
                      value={form.phone} onChange={(e) => setForm({...form, phone: e.target.value})}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 mt-6">
                  <button 
                    type="submit" 
                    disabled={isSubmitting} 
                    className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md shadow-blue-500/30 transition-all disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> กำลังส่งข้อมูล...</>
                    ) : (
                      <>📤 ส่งเรื่องร้องเรียน</>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* 🔍 ส่วนที่ 2: ติดตามสถานะ */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* ✨ อัปเกรด: กล่องติดตามสถานะ ค้นหาได้ */}
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
               <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                 <span className="text-xl">📋</span> ติดตามสถานะงาน
               </h3>

               {/* ช่องค้นหา */}
               <div className="mb-4">
                 <input 
                   type="text" 
                   placeholder="🔍 ค้นหาสถานที่, ประเภท, หรือชื่อผู้แจ้ง..." 
                   value={searchQuery}
                   onChange={(e) => setSearchQuery(e.target.value)}
                   className="w-full border border-slate-300 rounded-xl px-4 py-2.5 bg-slate-50 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                 />
               </div>
               
               {/* รายการอัปเดต (เลื่อน scroll ได้ถ้าเยอะ) */}
               <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                 {isLoadingReports ? (
                   <p className="text-center text-slate-400 text-sm py-4 animate-pulse">กำลังโหลดข้อมูล...</p>
                 ) : filteredReports.length > 0 ? (
                   filteredReports.map((report) => (
                     <div key={report.id} className="p-4 border border-slate-100 bg-slate-50 rounded-2xl relative overflow-hidden transition-all hover:border-blue-200">
                       <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${
                         report.status === 'resolved' ? 'bg-green-500' : 
                         report.status === 'in-progress' ? 'bg-blue-500' : 'bg-yellow-400'
                       }`}></div>
                       <div className="flex justify-between items-start mb-2">
                         <span className={`text-[10px] font-black px-2.5 py-1 rounded-md ${
                           report.status === 'resolved' ? 'bg-green-100 text-green-700' : 
                           report.status === 'in-progress' ? 'bg-blue-100 text-blue-700' : 'bg-yellow-100 text-yellow-700'
                         }`}>
                           {report.status === 'resolved' ? 'ดำเนินการแล้ว' : 
                            report.status === 'in-progress' ? 'กำลังดำเนินการ' : 'กำลังตรวจสอบ'}
                         </span>
                         <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap ml-2">
                           {formatThaiDate(report.createdAt)}
                         </span>
                       </div>
                       <p className="font-bold text-slate-700 text-sm truncate">{report.type}</p>
                       <p className="text-xs text-slate-500 mt-1 truncate">📍 {report.locationDetails}</p>
                       {report.reporterName && (
                         <p className="text-[10px] text-slate-400 mt-1">ผู้แจ้ง: {report.reporterName}</p>
                       )}
                     </div>
                   ))
                 ) : (
                   <div className="text-center py-8 text-slate-400">
                     <span className="text-3xl block mb-2 opacity-30">📭</span>
                     <p className="text-sm">ไม่พบประวัติการแจ้ง</p>
                   </div>
                 )}
               </div>
            </div>

            {/* กล่องติดต่อฉุกเฉิน */}
            <div className="bg-gradient-to-br from-red-500 to-rose-600 p-6 rounded-3xl shadow-lg text-white">
              <h3 className="font-bold text-lg mb-2">📞 สายด่วนฉุกเฉิน</h3>
              <p className="text-red-100 text-sm mb-4">หากเป็นเหตุไฟไหม้รุนแรง หรือมีผลกระทบต่อชีวิตและทรัพย์สินฉุกเฉิน</p>
              <div className="space-y-3">
                <a href="tel:199" className="flex items-center gap-3 bg-white/10 hover:bg-white/20 p-3 rounded-xl transition-colors">
                  <span className="text-2xl">🚒</span>
                  <div>
                    <p className="font-black text-xl leading-none">199</p>
                    <p className="text-xs text-red-100">แจ้งเหตุไฟไหม้ / ดับเพลิง</p>
                  </div>
                </a>
              </div>
            </div>

          </div>

        </div>
      </div>
      
      {/* CSS เล็กน้อยให้ Scrollbar สวยขึ้น */}
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
      `}} />
    </main>
  );
}