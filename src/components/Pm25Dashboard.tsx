"use client";

import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid } from 'recharts';

type AqiData = {
  label: string;
  aqi: number;
  dateObj?: any;
};

// สีมาตรฐานดัชนีคุณภาพอากาศประเทศไทย (TH AQI)
const getAqiColor = (aqi: number) => {
  if (aqi <= 25) return "#2563eb"; 
  if (aqi <= 50) return "#16a34a"; 
  if (aqi <= 100) return "#eab308"; 
  if (aqi <= 200) return "#f97316"; 
  return "#dc2626"; 
};

const getAqiText = (aqi: number) => {
  if (aqi <= 25) return "คุณภาพอากาศดีมาก";
  if (aqi <= 50) return "คุณภาพอากาศดี";
  if (aqi <= 100) return "ปานกลาง";
  if (aqi <= 200) return "เริ่มมีผลกระทบต่อสุขภาพ";
  return "มีผลกระทบต่อสุขภาพ";
};

// ✨ [เพิ่มใหม่] ฟังก์ชันคำแนะนำด้านสุขภาพแบบทางการ
const getHealthAdvice = (aqi: number) => {
  if (aqi <= 50) return "ประชาชนทุกคนสามารถทำกิจกรรมกลางแจ้งและการท่องเที่ยวได้ตามปกติ";
  if (aqi <= 100) return "ประชาชนทั่วไปสามารถทำกิจกรรมกลางแจ้งได้ / กลุ่มเสี่ยง (เด็ก คนชรา ผู้ป่วยโรคทางเดินหายใจ) ควรลดระยะเวลาทำกิจกรรมกลางแจ้ง";
  if (aqi <= 200) return "ประชาชนควรลดระยะเวลาการทำกิจกรรมกลางแจ้ง หรือใช้อุปกรณ์ป้องกันตนเอง (สวมหน้ากากอนามัย) หากมีความจำเป็น";
  return "ทุกคนควรงดกิจกรรมกลางแจ้งทุกชนิด หลีกเลี่ยงพื้นที่ที่มีมลพิษสูง และสวมหน้ากาก N95 ตลอดเวลาเมื่ออยู่นอกอาคาร";
};

export default function Pm25Dashboard() {
  const [view, setView] = useState<'daily' | 'monthly' | 'yearly'>('daily');
  const [chartData, setChartData] = useState<AqiData[]>([]);
  const [summary, setSummary] = useState({ latest: 0, average: 0 });
  const [isLoading, setIsLoading] = useState(true);
  
  const [dbData, setDbData] = useState<{ daily: AqiData[], monthly: AqiData[], yearly: AqiData[] }>({ 
    daily: [], monthly: [], yearly: [] 
  });

  useEffect(() => {
    const fetchStatsData = async () => {
      try {
        const res = await fetch('/api/stats');
        const result = await res.json();
        if (result.success) {
          setDbData(result.data);
        }
      } catch (error) {
        console.error("Error fetching PM2.5 stats:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchStatsData();
  }, []);

  useEffect(() => {
    if (isLoading) return;
    const selectedData: AqiData[] = dbData[view] || [];
    setChartData(selectedData);

    if (selectedData.length > 0) {
      const latestAqi = selectedData[selectedData.length - 1].aqi;
      const avgAqi = Math.round(selectedData.reduce((sum, item) => sum + item.aqi, 0) / selectedData.length);
      setSummary({ latest: latestAqi, average: avgAqi });
    } else {
      setSummary({ latest: 0, average: 0 });
    }
  }, [view, dbData, isLoading]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const aqiValue = payload[0].value;
      return (
        <div className="bg-white p-4 rounded shadow-md border border-gray-200">
          <p className="text-gray-600 font-semibold mb-2 border-b pb-1">{label}</p>
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded-sm" style={{ backgroundColor: getAqiColor(aqiValue) }}></div>
            <p className="text-2xl font-bold" style={{ color: getAqiColor(aqiValue) }}>{aqiValue}</p>
          </div>
          <p className="text-sm mt-2 text-gray-700 font-medium">{getAqiText(aqiValue)}</p>
        </div>
      );
    }
    return null;
  };

  if (isLoading) {
    return (
      <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200 mt-8 flex flex-col items-center justify-center h-[400px]">
        <div className="w-8 h-8 border-4 border-blue-800 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-gray-600 font-medium">ระบบกำลังประมวลผลข้อมูลสถิติ...</p>
      </div>
    );
  }

  // ✨ [เพิ่มใหม่] ฟังก์ชันกดปรินต์หน้านี้
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="bg-white rounded-lg shadow-md border border-gray-200 mt-8 overflow-hidden" id="official-dashboard">
      
      {/* Header */}
      <div className="bg-blue-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-blue-900 font-bold text-xs border-2 border-yellow-500 shadow-sm">
            โลโก้
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">รายงานสถิติสถานการณ์และคุณภาพอากาศ (AQI)</h2>
            <p className="text-blue-200 text-sm mt-1">ศูนย์เฝ้าระวังคุณภาพอากาศและมลพิษ</p>
          </div>
        </div>
        
        {/* ✨ [เพิ่มใหม่] ปุ่ม Print สำหรับเจ้าหน้าที่ (ซ่อนตอนกดพิมพ์จริง) */}
        <button onClick={handlePrint} className="hidden md:flex items-center gap-2 bg-blue-800 hover:bg-blue-700 text-white px-4 py-2 rounded text-sm transition-colors border border-blue-700 print:hidden">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
          </svg>
          พิมพ์รายงาน
        </button>
      </div>

      <div className="p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 border-b pb-4 print:hidden">
          <p className="text-gray-600 font-medium text-sm">เลือกช่วงเวลาที่ต้องการแสดงผล</p>
          <div className="flex border border-gray-300 rounded overflow-hidden w-full md:w-auto">
            <button onClick={() => setView('daily')} className={`flex-1 md:flex-none px-6 py-2 text-sm font-semibold transition-all ${view === 'daily' ? 'bg-blue-800 text-white' : 'bg-gray-50 text-gray-600 hover:bg-gray-100'}`}>ข้อมูลรายวัน</button>
            <button onClick={() => setView('monthly')} className={`flex-1 md:flex-none px-6 py-2 text-sm font-semibold transition-all border-l border-gray-300 ${view === 'monthly' ? 'bg-blue-800 text-white' : 'bg-gray-50 text-gray-600 hover:bg-gray-100'}`}>ข้อมูลรายเดือน</button>
            <button onClick={() => setView('yearly')} className={`flex-1 md:flex-none px-6 py-2 text-sm font-semibold transition-all border-l border-gray-300 ${view === 'yearly' ? 'bg-blue-800 text-white' : 'bg-gray-50 text-gray-600 hover:bg-gray-100'}`}>ข้อมูลรายปี</button>
          </div>
        </div>

        {/* กล่องสรุป */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="bg-white rounded border border-gray-200 p-5 shadow-sm border-l-4 border-l-blue-800">
            <p className="text-gray-500 text-xs font-bold tracking-wide uppercase mb-1">สถานการณ์ล่าสุด ({view === 'daily' ? 'ข้อมูลรายวัน' : view === 'monthly' ? 'ข้อมูลรายเดือน' : 'ข้อมูลรายปี'})</p>
            <div className="flex items-end justify-between mt-2">
              <span className="text-4xl font-bold" style={{ color: getAqiColor(summary.latest) }}>{summary.latest}</span>
              <span className="text-sm font-medium px-3 py-1 rounded-sm text-white" style={{ backgroundColor: getAqiColor(summary.latest) }}>
                {getAqiText(summary.latest)}
              </span>
            </div>
          </div>
          
          <div className="bg-white rounded border border-gray-200 p-5 shadow-sm border-l-4 border-l-gray-400">
            <p className="text-gray-500 text-xs font-bold tracking-wide uppercase mb-1">ค่าเฉลี่ยสะสม (Average)</p>
            <div className="flex items-end justify-between mt-2">
              <span className="text-4xl font-bold" style={{ color: getAqiColor(summary.average) }}>{summary.average}</span>
              <span className="text-sm font-medium px-3 py-1 rounded-sm text-white" style={{ backgroundColor: getAqiColor(summary.average) }}>
                {getAqiText(summary.average)}
              </span>
            </div>
          </div>
        </div>

        {/* ✨ [เพิ่มใหม่] กล่องข้อแนะนำด้านสุขภาพ */}
        <div className="mb-8 bg-gray-50 rounded border border-gray-200 p-4 flex gap-4 items-start">
          <div className="mt-1">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-800" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h3 className="font-bold text-gray-800 text-sm">ข้อแนะนำการปฏิบัติตน (สำหรับสถานการณ์ล่าสุด)</h3>
            <p className="text-gray-600 text-sm mt-1 leading-relaxed">
              {getHealthAdvice(summary.latest)}
            </p>
          </div>
        </div>

        {/* กราฟสถิติ */}
        <div className="h-[350px] w-full border border-gray-200 p-4 rounded bg-gray-50">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
              <XAxis dataKey="label" stroke="#6b7280" fontSize={12} tickLine={false} axisLine={true} dy={10} />
              <YAxis stroke="#6b7280" fontSize={12} tickLine={false} axisLine={true} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(0,0,0,0.05)' }} />
              <Bar dataKey="aqi" radius={[2, 2, 0, 0]} maxBarSize={60}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={getAqiColor(entry.aqi)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* ✨ [เพิ่มใหม่] แถบอธิบายระดับสี (Legend) ไว้ใต้กราฟ */}
        <div className="mt-6 border border-gray-200 rounded p-4">
          <p className="text-xs font-bold text-gray-500 mb-3 uppercase tracking-wide">เกณฑ์มาตรฐานคุณภาพอากาศ (AQI)</p>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-[#2563eb]"></div><span className="text-xs text-gray-600">0-25 ดีมาก</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-[#16a34a]"></div><span className="text-xs text-gray-600">26-50 ดี</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-[#eab308]"></div><span className="text-xs text-gray-600">51-100 ปานกลาง</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-[#f97316]"></div><span className="text-xs text-gray-600">101-200 เริ่มมีผลกระทบ</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-[#dc2626]"></div><span className="text-xs text-gray-600">201+ อันตราย</span></div>
          </div>
        </div>

      </div>
      
      {/* Footer */}
      <div className="bg-gray-100 px-6 py-3 border-t border-gray-200 text-xs text-gray-500 flex justify-between items-center">
        <p>ข้อมูลอ้างอิงเกณฑ์มาตรฐานของกรมควบคุมมลพิษ</p>
        <p>สร้างรายงานเมื่อ: {new Date().toLocaleString('th-TH')}</p>
      </div>
    </div>
  );
}