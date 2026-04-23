"use client";

import { useState } from 'react';
import Navbar from '../../../components/Navbar';

export default function ReportPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  
  // State สำหรับเก็บข้อมูลฟอร์มแบบเพียวๆ ไม่พึ่ง LINE
  const [form, setForm] = useState({
    type: 'เผาขยะ/หญ้า',
    location: '',
    detail: '',
    name: '',
    phone: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus('idle');

    try {
      // เรียกใช้ API ฝั่งเว็บเพื่อบันทึกลง Database ของคุณ
      const res = await fetch('/api/report/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: form.type,
          locationDetails: form.location,
          description: form.detail,
          reporterName: form.name || 'ไม่ประสงค์ออกนาม', // ไม่ต้องง้อชื่อจาก LINE
          reporterPhone: form.phone || '-',
          status: 'pending'
        })
      });

      if (res.ok) {
        setSubmitStatus('success');
        setForm({ type: 'เผาขยะ/หญ้า', location: '', detail: '', name: '', phone: '' }); // ล้างฟอร์ม
        
        // ซ่อนข้อความสำเร็จหลังผ่านไป 5 วินาที
        setTimeout(() => setSubmitStatus('idle'), 5000);
      } else {
        setSubmitStatus('error');
      }
    } catch (error) {
      console.error("Error submitting report:", error);
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar />
      
      <div className="max-w-6xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <h1 className="text-3xl font-black text-slate-800 flex items-center gap-3">
            <span className="text-4xl">🚨</span> แจ้งเบาะแสมลพิษและติดตามงาน
          </h1>
          <p className="text-slate-500 mt-2 font-medium">ศูนย์รับเรื่องร้องเรียนปัญหาฝุ่นควัน จังหวัดอุบลราชธานีและยโสธร</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          
          {/* 📝 ส่วนที่ 1: ฟอร์มแจ้งปัญหา (Web Form 100%) */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="bg-gradient-to-r from-red-500 to-rose-600 px-6 py-4">
                <h2 className="text-white font-bold text-lg">ฟอร์มแจ้งเรื่องร้องเรียน (ไม่ต้องล็อกอิน)</h2>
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
                      <p className="text-sm">ไม่สามารถส่งข้อมูลได้ กรุณาลองใหม่อีกครั้ง</p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">ประเภทปัญหา <span className="text-red-500">*</span></label>
                    <select 
                      required
                      value={form.type}
                      onChange={(e) => setForm({...form, type: e.target.value})}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all"
                    >
                      <option value="เผาขยะ/หญ้า">🔥 แอบเผาขยะ / เผาหญ้า / เผาป่า</option>
                      <option value="ควันโรงงาน">🏭 ควันดำจากโรงงาน / สถานประกอบการ</option>
                      <option value="ควันรถยนต์">🚗 ควันดำจากยานพาหนะ</option>
                      <option value="ฝุ่นก่อสร้าง">🏗️ ฝุ่นละอองจากการก่อสร้าง</option>
                      <option value="อื่นๆ">อื่นๆ</option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">สถานที่เกิดเหตุ (ระบุให้ชัดเจน) <span className="text-red-500">*</span></label>
                    <input 
                      type="text" required placeholder="เช่น ซอย... ถนน... ใกล้วัด..."
                      value={form.location} onChange={(e) => setForm({...form, location: e.target.value})}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">รายละเอียดเพิ่มเติม</label>
                    <textarea 
                      rows={4} placeholder="อธิบายลักษณะปัญหาที่พบเห็น..."
                      value={form.detail} onChange={(e) => setForm({...form, detail: e.target.value})}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none resize-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">ชื่อผู้แจ้ง <span className="text-slate-400 font-normal">(ไม่บังคับ)</span></label>
                    <input 
                      type="text" placeholder="ชื่อ - นามสกุล"
                      value={form.name} onChange={(e) => setForm({...form, name: e.target.value})}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">เบอร์ติดต่อ <span className="text-slate-400 font-normal">(ไม่บังคับ)</span></label>
                    <input 
                      type="tel" placeholder="08X-XXX-XXXX"
                      value={form.phone} onChange={(e) => setForm({...form, phone: e.target.value})}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 mt-6">
                  <button 
                    type="submit" 
                    disabled={isSubmitting} 
                    className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-white bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 shadow-md shadow-red-500/30 transition-all disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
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

          {/* 🔍 ส่วนที่ 2: ติดตามสถานะ (Mockup) */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
              <h3 className="font-bold text-lg text-slate-800 mb-4 flex items-center gap-2">
                <span>📋</span> สถานะการดำเนินงานล่าสุด
              </h3>
              
              <div className="space-y-4">
                {/* Item 1 */}
                <div className="p-4 border border-slate-100 bg-slate-50 rounded-2xl">
                  <div className="flex justify-between items-start mb-2">
                    <span className="bg-yellow-100 text-yellow-700 text-xs font-bold px-2.5 py-1 rounded-md">กำลังตรวจสอบ</span>
                    <span className="text-xs text-slate-400 font-medium">10 นาทีที่แล้ว</span>
                  </div>
                  <p className="font-bold text-slate-700 text-sm">พบการเผาหญ้าข้างทาง</p>
                  <p className="text-xs text-slate-500 mt-1">📍 ถนนเลี่ยงเมือง, อ.เมือง</p>
                </div>

                {/* Item 2 */}
                <div className="p-4 border border-slate-100 bg-slate-50 rounded-2xl">
                  <div className="flex justify-between items-start mb-2">
                    <span className="bg-green-100 text-green-700 text-xs font-bold px-2.5 py-1 rounded-md">ดำเนินการแก้ไขแล้ว</span>
                    <span className="text-xs text-slate-400 font-medium">เมื่อวานนี้</span>
                  </div>
                  <p className="font-bold text-slate-700 text-sm">ควันดำจากโรงงานอุตสาหกรรม</p>
                  <p className="text-xs text-slate-500 mt-1">📍 เขตอุตสาหกรรม, อ.วารินชำราบ</p>
                </div>

                {/* Item 3 */}
                <div className="p-4 border border-slate-100 bg-slate-50 rounded-2xl">
                  <div className="flex justify-between items-start mb-2">
                    <span className="bg-slate-200 text-slate-600 text-xs font-bold px-2.5 py-1 rounded-md">รับเรื่องแล้ว</span>
                    <span className="text-xs text-slate-400 font-medium">2 วันที่แล้ว</span>
                  </div>
                  <p className="font-bold text-slate-700 text-sm">ฝุ่นจากการก่อสร้างถนน</p>
                  <p className="text-xs text-slate-500 mt-1">📍 ซอยชยางกูร 42</p>
                </div>
              </div>

              <button className="w-full mt-4 py-2 text-sm font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors">
                ดูประวัติทั้งหมด
              </button>
            </div>

            {/* Contact Info */}
            <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 rounded-3xl shadow-lg text-white">
              <h3 className="font-bold text-lg mb-2">📞 สายด่วนฉุกเฉิน</h3>
              <p className="text-blue-100 text-sm mb-4">หากเป็นเหตุไฟไหม้รุนแรง หรือมีผลกระทบต่อชีวิตและทรัพย์สินฉุกเฉิน</p>
              <div className="space-y-3">
                <a href="tel:199" className="flex items-center gap-3 bg-white/10 hover:bg-white/20 p-3 rounded-xl transition-colors">
                  <span className="text-2xl">🚒</span>
                  <div>
                    <p className="font-black text-xl leading-none">199</p>
                    <p className="text-xs text-blue-200">แจ้งเหตุไฟไหม้ / ดับเพลิง</p>
                  </div>
                </a>
                <a href="tel:1650" className="flex items-center gap-3 bg-white/10 hover:bg-white/20 p-3 rounded-xl transition-colors">
                  <span className="text-2xl">กรม</span>
                  <div>
                    <p className="font-black text-xl leading-none">1650</p>
                    <p className="text-xs text-blue-200">สายด่วนกรมควบคุมมลพิษ</p>
                  </div>
                </a>
              </div>
            </div>
          </div>

        </div>
      </div>
    </main>
  );
}