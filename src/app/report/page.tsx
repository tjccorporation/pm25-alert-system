"use client";
import { useState, useEffect } from 'react';
import liff from '@line/liff';
import { supabase } from '../../lib/supabase'; // ⚠️ เช็ค Path ให้ตรงกับไฟล์ supabase.ts ของคุณนะครับ (ใช้ @/lib หรือ ../../lib)

export default function ReportPage() {
  const [userId, setUserId] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState("ท่อแตก/น้ำไม่ไหล");
  const [desc, setDesc] = useState("");
  const [locationDetails, setLocationDetails] = useState("");
  const [coords, setCoords] = useState<{lat: number, lng: number} | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  // 🟢 เพิ่ม State เช็คว่า LIFF พร้อมหรือยัง
  const [isLiffReady, setIsLiffReady] = useState(false);

  useEffect(() => {
    // กำหนดค่า LIFF ID จาก Environment
    const liffId = process.env.NEXT_PUBLIC_LIFF_ID;
    
    if (!liffId) {
      console.error("LIFF ID is missing!");
      return;
    }

    liff.init({ liffId }).then(() => {
      if (liff.isLoggedIn()) {
        liff.getProfile().then(profile => {
          setUserId(profile.userId);
          setReporterName(profile.displayName);
          setIsLiffReady(true); // 🟢 บอกระบบว่าดึงชื่อเสร็จแล้ว
        }).catch(err => {
          console.error("Profile Error:", err);
          setIsLiffReady(true);
        });
      } else { 
        liff.login(); 
      }
    }).catch(err => {
      console.error("LIFF Init Error:", err);
      setIsLiffReady(true);
    });
  }, []);

  const getLocation = () => {
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition((pos) => {
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setIsLocating(false);
    }, (err) => {
      alert("กรุณาอนุญาตการเข้าถึงตำแหน่ง GPS ของคุณครับ");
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
      const fileName = `${Date.now()}_${userId || 'anonymous'}.jpg`;
      const { data, error } = await supabase.storage
        .from('reports') 
        .upload(fileName, imageFile);

      if (error) {
        alert("อัปโหลดรูปไม่สำเร็จ: " + error.message);
        setIsUploading(false);
        return; // 🔴 สำคัญมาก! ถ้าอัปรูปพัง ต้องหยุดการทำงานทันที ไม่ส่งข้อมูลต่อ
      } else {
        const { data: urlData } = supabase.storage.from('reports').getPublicUrl(fileName);
        uploadedImageUrl = urlData.publicUrl;
      }
    }

    // 2. ส่งข้อมูลเข้า API
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userId, 
          reporterName: reporterName || "ไม่ระบุชื่อ (ดึงโปรไฟล์ไม่ได้)", 
          reporterPhone: phone,
          type: type, 
          description: desc, 
          locationDetails: locationDetails,
          lat: coords.lat, 
          lng: coords.lng,
          imageUrl: uploadedImageUrl 
        })
      });

      if (res.ok) {
        alert("ส่งแจ้งเหตุสำเร็จ!");
        
        // เคลียร์ค่าทั้งหมด
        setPhone("");
        setDesc("");
        setLocationDetails("");
        setCoords(null);
        setImageFile(null);
        
        // ปิดหน้าต่าง LIFF
        if (liff.isInClient()) {
          liff.closeWindow();
        } else {
          window.location.reload(); 
        }
      } else {
        const errorData = await res.json();
        alert(`เกิดข้อผิดพลาด: ${errorData.error || 'ไม่สามารถส่งข้อมูลได้'}`);
      }
    } catch (err) {
      alert("ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="p-5 bg-white min-h-screen font-sans pb-20">
      <h1 className="text-xl font-bold text-[#0d2b5e] mb-4 text-center">📢 รายงานเหตุ/ขอความช่วยเหลือ</h1>
      
      {/* 🟢 แสดงสถานะการโหลด LIFF */}
      {!isLiffReady && (
        <div className="bg-yellow-50 text-yellow-700 p-3 rounded-xl mb-4 text-sm text-center font-bold animate-pulse">
          ⏳ กำลังดึงข้อมูลโปรไฟล์ LINE ของคุณ...
        </div>
      )}

      <div className="space-y-4">
        {/* แสดงชื่อผู้แจ้ง */}
        {reporterName && (
          <div className="text-sm font-bold text-gray-600 bg-gray-100 p-3 rounded-xl">
            👤 ผู้แจ้ง: {reporterName}
          </div>
        )}

        <input type="tel" placeholder="เบอร์โทรศัพท์ติดต่อ" className="w-full p-4 border rounded-2xl bg-gray-50 focus:ring-2 focus:ring-blue-500 outline-none"
          value={phone} onChange={(e) => setPhone(e.target.value)} />

        <select className="w-full p-4 border rounded-2xl bg-gray-50 outline-none" value={type} onChange={(e) => setType(e.target.value)}>
          <option>ท่อแตก/น้ำไม่ไหล</option>
          <option>ไฟฟ้าขัดข้อง</option>
          <option>พายุ/ต้นไม้ล้ม</option>
          <option>ถนน/ทางเท้าชำรุด</option>
          <option>อื่นๆ</option>
        </select>

        <textarea placeholder="รายละเอียดเหตุการณ์" className="w-full p-4 border rounded-2xl bg-gray-50 h-24 outline-none"
          value={desc} onChange={(e) => setDesc(e.target.value)} />

        {/* 📸 ส่วนอัปโหลดรูป */}
        <div className="border-2 border-dashed border-gray-200 p-4 rounded-2xl text-center hover:bg-gray-50 transition-colors">
          <label className="block text-xs font-black text-gray-400 mb-2 uppercase">แนบรูปภาพประกอบ</label>
          <input type="file" accept="image/*" className="hidden" id="img-upload" 
            onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
          <label htmlFor="img-upload" className="cursor-pointer inline-block px-6 py-2 bg-gray-100 hover:bg-gray-200 rounded-full text-sm font-bold text-gray-600">
            {imageFile ? `✅ ${imageFile.name}` : "📷 เลือกรูปภาพจากกล้อง"}
          </label>
        </div>

        {/* 📍 ส่วนพิกัด */}
        <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100">
          <button onClick={getLocation} className={`w-full py-3 rounded-xl font-bold text-white mb-2 transition-all ${coords ? 'bg-green-500 shadow-lg shadow-green-200' : 'bg-blue-600 hover:bg-blue-700'}`}>
            {isLocating ? "กำลังค้นหาตำแหน่ง..." : coords ? "✅ บันทึกพิกัดสำเร็จ" : "📍 ระบุพิกัดปัจจุบัน"}
          </button>
          <input type="text" placeholder="ระบุจุดสังเกต (เช่น หน้าวัด, ซอย 5)" 
            className="w-full p-3 border-none rounded-xl mt-2 text-sm bg-white"
            value={locationDetails} onChange={(e) => setLocationDetails(e.target.value)} />
        </div>

        <button 
          onClick={handleSubmit} 
          disabled={isUploading || !isLiffReady} // 🟢 ป้องกันการกดส่งถ้ารูปกำลังอัปโหลด หรือ LIFF ยังไม่พร้อม
          className={`w-full py-4 rounded-2xl font-black text-lg shadow-xl transition-all ${isUploading || !isLiffReady ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#0d2b5e] text-white hover:scale-[1.02]'}`}
        >
          {isUploading ? "กำลังอัปโหลดข้อมูลและรูปภาพ..." : "🚀 ยืนยันการส่งข้อมูล"}
        </button>
      </div>
    </div>
  );
}