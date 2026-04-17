"use client";
import { useState, useEffect } from 'react';
import liff from '@line/liff';
import { supabase } from '../.././lib/supabase'; // 📸 อย่าลืมเชื่อมต่อ supabase client

export default function ReportPage() {
  const [userId, setUserId] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState("ท่อแตก/น้ำไม่ไหล");
  const [desc, setDesc] = useState("");
  const [locationDetails, setLocationDetails] = useState("");
  const [coords, setCoords] = useState<{lat: number, lng: number} | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null); // เก็บไฟล์รูป
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    liff.init({ liffId: process.env.NEXT_PUBLIC_LIFF_ID! }).then(() => {
      if (liff.isLoggedIn()) {
        liff.getProfile().then(profile => {
          setUserId(profile.userId);
          setReporterName(profile.displayName);
        });
      } else { liff.login(); }
    });
  }, []);

  const getLocation = () => {
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition((pos) => {
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setIsLocating(false);
    }, (err) => {
      alert("กรุณาอนุญาตการเข้าถึงตำแหน่ง");
      setIsLocating(false);
    });
  };

  const handleSubmit = async () => {
    if (!phone || !coords || !locationDetails) {
      return alert("กรุณากรอกข้อมูลและปักหมุดพิกัดให้ครบถ้วน");
    }

    setIsUploading(true);
    let uploadedImageUrl = null;

    // 1. อัปโหลดรูปภาพเข้า Supabase (ถ้ามี)
    if (imageFile) {
      const fileName = `${Date.now()}_${userId}.jpg`;
      const { data, error } = await supabase.storage
        .from('reports') // ⚠️ ต้องไปสร้าง Bucket ชื่อ reports ใน Supabase ก่อนนะครับ
        .upload(fileName, imageFile);

      if (error) {
        alert("อัปโหลดรูปไม่สำเร็จ: " + error.message);
      } else {
        const { data: urlData } = supabase.storage.from('reports').getPublicUrl(fileName);
        uploadedImageUrl = urlData.publicUrl;
      }
    }

    // 2. ส่งข้อมูลเข้า API
    const res = await fetch('/api/report', {
      method: 'POST',
      body: JSON.stringify({
        userId, 
        reporterName, 
        reporterPhone: phone,
        type, 
        description: desc, 
        locationDetails,
        lat: coords.lat, 
        lng: coords.lng,
        imageUrl: uploadedImageUrl // ส่ง URL รูปไปด้วย
      })
    });

    setIsUploading(false);

    if (res.ok) {
      alert("ส่งแจ้งเหตุสำเร็จ!");
      liff.closeWindow();
    } else {
      alert("เกิดข้อผิดพลาดในการส่งข้อมูล");
    }
  };

  return (
    <div className="p-5 bg-white min-h-screen font-sans">
      <h1 className="text-xl font-bold text-[#0d2b5e] mb-4 text-center">📢 รายงานเหตุ/ขอความช่วยเหลือ</h1>
      
      <div className="space-y-4">
        <input type="tel" placeholder="เบอร์โทรศัพท์ติดต่อ" className="w-full p-4 border rounded-2xl bg-gray-50 focus:ring-2 focus:ring-blue-500 outline-none"
          onChange={(e) => setPhone(e.target.value)} />

        <select className="w-full p-4 border rounded-2xl bg-gray-50 outline-none" onChange={(e) => setType(e.target.value)}>
          <option>ท่อแตก/น้ำไม่ไหล</option>
          <option>ไฟฟ้าขัดข้อง</option>
          <option>พายุ/ต้นไม้ล้ม</option>
          <option>อื่นๆ</option>
        </select>

        <textarea placeholder="รายละเอียดเหตุการณ์" className="w-full p-4 border rounded-2xl bg-gray-50 h-24 outline-none"
          onChange={(e) => setDesc(e.target.value)} />

        {/* 📸 ส่วนอัปโหลดรูป */}
        <div className="border-2 border-dashed border-gray-200 p-4 rounded-2xl text-center">
          <label className="block text-xs font-black text-gray-400 mb-2 uppercase">แนบรูปภาพประกอบ</label>
          <input type="file" accept="image/*" className="hidden" id="img-upload" 
            onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
          <label htmlFor="img-upload" className="cursor-pointer inline-block px-6 py-2 bg-gray-100 rounded-full text-sm font-bold text-gray-600">
            {imageFile ? "✅ เลือกรูปเรียบร้อย" : "📷 เลือกรูปภาพจากกล้อง"}
          </label>
        </div>

        {/* 📍 ส่วนพิกัด */}
        <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100">
          <button onClick={getLocation} className={`w-full py-3 rounded-xl font-bold text-white mb-2 transition-all ${coords ? 'bg-green-500' : 'bg-blue-600'}`}>
            {isLocating ? "กำลังค้นหาตำแหน่ง..." : coords ? "✅ บันทึกพิกัดสำเร็จ" : "📍 ระบุพิกัดปัจจุบัน"}
          </button>
          <input type="text" placeholder="ระบุจุดสังเกต (เช่น หน้าวัด, ซอย 5)" 
            className="w-full p-3 border-none rounded-xl mt-2 text-sm bg-white"
            onChange={(e) => setLocationDetails(e.target.value)} />
        </div>

        <button 
          onClick={handleSubmit} 
          disabled={isUploading}
          className={`w-full py-4 rounded-2xl font-black text-lg shadow-xl transition-all ${isUploading ? 'bg-gray-400' : 'bg-[#0d2b5e] text-white hover:scale-[1.02]'}`}
        >
          {isUploading ? "กำลังประมวลผล..." : "🚀 ยืนยันการส่งข้อมูล"}
        </button>
      </div>
    </div>
  );
}