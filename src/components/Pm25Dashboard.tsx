"use client";

import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid } from 'recharts';

type AqiData = { label: string; aqi: number; dateObj?: any; };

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

const getHealthAdvice = (aqi: number) => {
  if (aqi <= 50) return "ประชาชนทุกคนสามารถทำกิจกรรมกลางแจ้งได้ตามปกติ";
  if (aqi <= 100) return "กลุ่มเสี่ยง (เด็ก ผู้สูงอายุ ผู้ป่วยโรคทางเดินหายใจ) ควรลดระยะเวลาทำกิจกรรมกลางแจ้ง";
  if (aqi <= 200) return "ประชาชนควรลดการทำกิจกรรมกลางแจ้ง และสวมหน้ากากอนามัยหากจำเป็น";
  return "ทุกคนควรงดกิจกรรมกลางแจ้ง หลีกเลี่ยงพื้นที่มลพิษ และสวมหน้ากาก N95 ตลอดเวลา";
};

const getAlertStyle = (aqi: number) => {
  if (aqi <= 100) return {
    wrap: "bg-blue-50 border-blue-200",
    icon: "bg-[#0d2b5e] text-white",
    title: "text-[#0d2b5e]",
    text: "text-blue-800",
  };
  if (aqi <= 200) return {
    wrap: "bg-amber-50 border-amber-200",
    icon: "bg-amber-700 text-white",
    title: "text-amber-900",
    text: "text-amber-800",
  };
  return {
    wrap: "bg-red-50 border-red-200",
    icon: "bg-red-700 text-white",
    title: "text-red-900",
    text: "text-red-800",
  };
};

export default function Pm25Dashboard() {
  const [view, setView] = useState<'daily' | 'monthly' | 'yearly'>('daily');
  const [chartData, setChartData] = useState<AqiData[]>([]);
  const [summary, setSummary] = useState({ latest: 0, average: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [dbData, setDbData] = useState<{ daily: AqiData[], monthly: AqiData[], yearly: AqiData[] }>({
    daily: [], monthly: [], yearly: []
  });

  // ✨ สร้างเวลาไทยสำหรับโชว์หน้า UI
  const [thaiCurrentTime, setThaiCurrentTime] = useState("");

  useEffect(() => {
    // อัปเดตเวลาไทยตอนโหลดหน้าเว็บ
    const now = new Date().toLocaleString('th-TH', { 
      timeZone: 'Asia/Bangkok',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    setThaiCurrentTime(now);

    fetch('/api/stats')
      .then(r => r.json())
      .then(result => { if (result.success) setDbData(result.data); })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    if (isLoading) return;
    const data = dbData[view] || [];
    setChartData(data);
    if (data.length > 0) {
      setSummary({
        latest: data[data.length - 1].aqi,
        average: Math.round(data.reduce((s, d) => s + d.aqi, 0) / data.length),
      });
    }
  }, [view, dbData, isLoading]);

  const alertStyle = getAlertStyle(summary.latest);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload?.length) {
      const v = payload[0].value;
      return (
        <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3">
          <p className="text-gray-500 text-xs font-semibold mb-1">{label}</p>
          <p className="text-2xl font-black" style={{ color: getAqiColor(v) }}>{v}</p>
          <p className="text-xs font-semibold mt-1" style={{ color: getAqiColor(v) }}>{getAqiText(v)}</p>
        </div>
      );
    }
    return null;
  };

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center h-64 bg-white rounded-2xl border border-gray-200 mt-6 shadow-sm">
      <div className="w-8 h-8 border-4 border-[#0d2b5e] border-t-transparent rounded-full animate-spin mb-3" />
      <p className="text-gray-500 text-sm font-medium">กำลังเตรียมข้อมูลสถิติเวลาไทย...</p>
    </div>
  );

  const tabViews = [
    { key: 'daily' as const, label: 'รายชั่วโมง (24 ชม.)' },
    { key: 'monthly' as const, label: 'รายวัน (เดือนนี้)' },
    { key: 'yearly' as const, label: 'รายเดือน (ปีนี้)' },
  ];

  return (
    <div className="rounded-2xl overflow-hidden border border-gray-200 shadow-sm mt-6 bg-white">

      {/* HEADER */}
      <div className="bg-[#0d2b5e]">
        <div className="px-6 py-8 flex flex-col items-center md:items-start gap-4">
          <div className="w-14 h-14 rounded-full bg-white border-2 border-[#c8a84b] flex items-center justify-center flex-shrink-0 shadow-inner">
            <span className="text-[#0d2b5e] font-black text-xl">ยส</span>
          </div>
          <div className="text-center md:text-left">
            <h2 className="text-white font-bold text-xl md:text-2xl leading-tight">ระบบติดตามคุณภาพอากาศ (PM2.5)</h2>
            <p className="text-blue-300 text-sm mt-1">
              สำนักงานสิ่งแวดล้อมและควบคุมมลพิษที่ 12 &nbsp;|&nbsp; จังหวัดยโสธร
            </p>
          </div>
        </div>

        {/* Status indicator bar */}
        <div className="flex flex-col md:flex-row items-center justify-between px-6 py-2.5 bg-white/5 border-t border-white/10 gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse shadow-[0_0_8px_rgba(74,222,128,0.6)]" />
            <span className="text-blue-200 text-[10px] md:text-xs font-medium">Auto Monitoring — ข้อมูลอัปเดตรายชั่วโมง (ไทย)</span>
          </div>
          <span className="text-blue-400 text-[10px] md:text-xs font-bold uppercase tracking-wider">
            ข้อมูลล่าสุด: {thaiCurrentTime}
          </span>
        </div>
      </div>

      <div className="p-5 md:p-8">

        {/* TAB NAVIGATION */}
        <div className="flex gap-1 bg-gray-100 p-1.5 rounded-2xl mb-8">
          {tabViews.map(t => (
            <button
              key={t.key}
              onClick={() => setView(t.key)}
              className={`flex-1 px-4 py-2.5 text-xs md:text-sm font-bold rounded-xl transition-all ${
                view === t.key
                  ? 'bg-white text-[#0d2b5e] shadow-md scale-[1.02]'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* STATISTIC CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm border-l-[6px] border-l-[#0d2b5e]">
            <p className="text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] mb-3">LATEST VALUE</p>
            <div className="flex items-center justify-between">
              <p className="text-6xl font-black italic tracking-tighter" style={{ color: getAqiColor(summary.latest) }}>
                {summary.latest}
              </p>
              <div className="text-right">
                <span
                  className="inline-block text-xs font-black px-3 py-1 rounded-lg text-white mb-2 shadow-sm"
                  style={{ background: getAqiColor(summary.latest) }}
                >
                  {getAqiText(summary.latest)}
                </span>
                <p className="text-[10px] text-gray-400 font-bold uppercase">หน่วย: AQI</p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm border-l-[6px] border-l-[#c8a84b]">
            <p className="text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] mb-3">PERIOD AVERAGE</p>
            <div className="flex items-center justify-between">
              <p className="text-6xl font-black italic tracking-tighter text-gray-700">
                {summary.average}
              </p>
              <div className="text-right">
                <span
                  className="inline-block text-xs font-black px-3 py-1 rounded-lg text-white mb-2 shadow-sm"
                  style={{ background: getAqiColor(summary.average) }}
                >
                  {getAqiText(summary.average)}
                </span>
                <p className="text-[10px] text-gray-400 font-bold uppercase">เฉลี่ยในช่วงเวลา</p>
              </div>
            </div>
          </div>
        </div>

        {/* HEALTH ADVICE BANNER */}
        <div className={`flex gap-4 items-center p-5 rounded-2xl border mb-8 transition-colors ${alertStyle.wrap}`}>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md ${alertStyle.icon}`}>
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <p className={`text-sm font-black mb-0.5 uppercase tracking-wide ${alertStyle.title}`}>คำแนะนำด้านสุขภาพ</p>
            <p className={`text-sm leading-relaxed font-bold ${alertStyle.text}`}>{getHealthAdvice(summary.latest)}</p>
          </div>
        </div>

        {/* CHART SECTION */}
        <div className="bg-gray-50/50 border border-gray-100 rounded-3xl p-6 mb-8 shadow-inner">
          <div className="flex justify-between items-center mb-6 px-2">
            <p className="text-sm font-black text-gray-700 uppercase tracking-widest">
              📈 สถิติย้อนหลัง (เวลาไทย) — {view === 'daily' ? 'รายชั่วโมง' : view === 'monthly' ? 'รายวัน' : 'รายเดือน'}
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 4, left: -28, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#9ca3af"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  interval={view === 'daily' ? 1 : 0}
                  angle={view === 'daily' ? -45 : 0}
                  textAnchor={view === 'daily' ? 'end' : 'middle'}
                />
                <YAxis stroke="#9ca3af" fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(0,0,0,0.03)' }} />
                <Bar dataKey="aqi" radius={[5, 5, 0, 0]} maxBarSize={view === 'daily' ? 30 : 50}>
                  {chartData.map((entry, i) => (
                    <Cell key={i} fill={getAqiColor(entry.aqi)} fillOpacity={0.9} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* COLOR SCALE LEGEND */}
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-3 border-t border-gray-100 pt-6">
          {[
            { color: "#2563eb", range: "0–25", label: "ดีมาก" },
            { color: "#16a34a", range: "26–50", label: "ดี" },
            { color: "#eab308", range: "51–100", label: "ปานกลาง" },
            { color: "#f97316", range: "101–200", label: "เริ่มมีผล" },
            { color: "#dc2626", range: "201+", label: "อันตราย" },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full shadow-sm" style={{ background: item.color }} />
              <div className="flex flex-col leading-none">
                <span className="text-[10px] text-gray-800 font-black">{item.label}</span>
                <span className="text-[9px] text-gray-400 font-bold">{item.range}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-gray-50 border-t border-gray-100 px-6 py-5 text-center">
        <p className="text-[10px] text-gray-400 font-black uppercase tracking-[0.3em]">
          © 2026 Yasothon Air Quality Monitoring Center
        </p>
      </div>
    </div>
  );
}