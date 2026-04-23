"use client";

import { useState, useEffect } from 'react';

export default function AdminSettingsPage() {
  const [isLineEnabled, setIsLineEnabled] = useState(true);
  const [aqiThreshold, setAqiThreshold] = useState(100);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false); // ✨ State สำหรับปุ่มเทส

  useEffect(() => {
    fetch('/api/admin/settings')
      .then(res => res.json())
      .then(result => {
        if (result.success && result.data) {
          if (result.data.LINE_NOTIFY_ENABLED !== undefined) {
            setIsLineEnabled(result.data.LINE_NOTIFY_ENABLED === 'true');
          }
          if (result.data.AQI_NOTIFY_THRESHOLD !== undefined) {
            setAqiThreshold(Number(result.data.AQI_NOTIFY_THRESHOLD));
          }
        }
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          LINE_NOTIFY_ENABLED: String(isLineEnabled),
          AQI_NOTIFY_THRESHOLD: String(aqiThreshold)
        })
      });
      
      const result = await res.json();
      if (result.success) {
        alert('✅ บันทึกการตั้งค่าสำเร็จ!');
      } else {
        alert('❌ เกิดข้อผิดพลาดในการบันทึก');
      }
    } catch (error) {
      alert('❌ ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้');
    } finally {
      setIsSaving(false);
    }
  };

  // ✨ ฟังก์ชันสำหรับกดเทสส่ง LINE
  const handleTestNotify = async () => {
    setIsTesting(true);
    try {
      const res = await fetch('/api/admin/test-notify', { method: 'POST' });
      const result = await res.json();
      
      if (result.success) {
        alert('✅ ส่งข้อความทดสอบเข้า LINE เรียบร้อยแล้ว!');
      } else {
        alert('❌ ส่งไม่สำเร็จ: ' + result.error);
      }
    } catch (error) {
      alert('❌ เกิดข้อผิดพลาดในการส่งข้อความทดสอบ');
    } finally {
      setIsTesting(false);
    }
  };

  if (isLoading) return <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-black text-gray-800 mb-2">⚙️ การตั้งค่าระบบ (Admin)</h1>
      <p className="text-gray-500 mb-8">จัดการการแจ้งเตือนและการทำงานของระบบ</p>

      <div className="bg-white rounded-3xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="p-6 md:p-8 space-y-8">
          
          {/* ส่วนตั้งค่า LINE */}
          <div>
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 gap-4">
              <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                <span className="text-[#00B900]">💬</span> ตั้งค่า LINE Notify
              </h2>
              {/* ✨ ปุ่มเทสแจ้งเตือน */}
              <button
                onClick={handleTestNotify}
                disabled={isTesting}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2 px-4 rounded-xl text-sm transition-colors flex items-center justify-center gap-2 border border-gray-200"
              >
                {isTesting ? (
                  <><div className="w-4 h-4 border-2 border-gray-500 border-t-transparent rounded-full animate-spin" /> กำลังส่ง...</>
                ) : (
                  <>🔔 ทดสอบส่งข้อความ</>
                )}
              </button>
            </div>
            
            <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100 space-y-6">
              
              {/* Toggle เปิด/ปิด */}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-bold text-gray-800">สถานะการส่งข้อความอัตโนมัติ</p>
                  <p className="text-sm text-gray-500">เปิดหรือปิดระบบเช็คฝุ่นรายชั่วโมง</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                  <input 
                    type="checkbox" 
                    className="sr-only peer"
                    checked={isLineEnabled}
                    onChange={(e) => setIsLineEnabled(e.target.checked)}
                  />
                  <div className="w-14 h-7 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-[#00B900]"></div>
                </label>
              </div>

              <hr className="border-gray-200" />

              {/* ตั้งค่าเกณฑ์ AQI */}
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex-1 min-w-[200px]">
                  <p className="font-bold text-gray-800">แจ้งเตือนเมื่อ AQI เกินเกณฑ์</p>
                  <p className="text-sm text-gray-500">ระบบจะส่งข้อความเมื่อค่าฝุ่นสูงกว่าตัวเลขนี้ (เริ่มอันตราย)</p>
                </div>
                <div className="flex items-center gap-2">
                  <input 
                    type="number" 
                    value={aqiThreshold}
                    onChange={(e) => setAqiThreshold(Number(e.target.value))}
                    disabled={!isLineEnabled}
                    className="w-24 border-2 border-gray-200 rounded-xl px-4 py-2 text-center font-bold text-gray-800 focus:border-blue-500 outline-none disabled:bg-gray-100 disabled:text-gray-400"
                  />
                  <span className="text-gray-500 font-bold">AQI</span>
                </div>
              </div>

            </div>
          </div>

        </div>
        
        {/* ปุ่มบันทึก */}
        <div className="bg-gray-50 px-6 py-5 border-t border-gray-100 flex justify-end">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-xl shadow-md transition-all disabled:opacity-50 flex items-center gap-2"
          >
            {isSaving ? 'กำลังบันทึก...' : '💾 บันทึกการตั้งค่า'}
          </button>
        </div>
      </div>
    </div>
  );
}