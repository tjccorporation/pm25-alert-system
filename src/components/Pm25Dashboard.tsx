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

  useEffect(() => {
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

  const alert = getAlertStyle(summary.latest);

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
    <div className="flex flex-col items-center justify-center h-64 bg-white rounded-2xl border border-gray-200 mt-6">
      <div className="w-8 h-8 border-4 border-[#0d2b5e] border-t-transparent rounded-full animate-spin mb-3" />
      <p className="text-gray-500 text-sm">กำลังโหลดข้อมูล...</p>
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
        <div className="flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-4">
            {/* Seal */}
            <div className="w-13 h-13 rounded-full bg-white border-2 border-[#c8a84b] flex items-center justify-center flex-shrink-0 w-12 h-12">
              <span className="text-[#0d2b5e] font-black text-lg">ยส</span>
            </div>
            <div>
              <h2 className="text-white font-bold text-base leading-tight">ระบบติดตามคุณภาพอากาศ PM2.5</h2>
              <p className="text-blue-300 text-xs mt-0.5">
                สำนักงานสิ่งแวดล้อมและควบคุมมลพิษที่ 12 &nbsp;|&nbsp; จังหวัดยโสธร
              </p>
            </div>
          </div>
          <button
            onClick={() => window.print()}
            className="hidden md:flex items-center gap-2 bg-transparent border border-[#c8a84b] text-[#c8a84b] px-3 py-2 rounded-lg text-xs font-semibold hover:bg-[#c8a84b]/10 transition-colors print:hidden"
          >
            พิมพ์รายงาน
          </button>
        </div>

        {/* Status bar */}
        <div className="flex items-center justify-between px-6 py-2 bg-white/5 border-t border-white/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-blue-200 text-xs">Real-time monitoring — อัปเดตทุก 1 ชั่วโมง</span>
          </div>
          <span className="text-blue-400 text-xs">{new Date().toLocaleString('th-TH')}</span>
        </div>
      </div>

      <div className="p-5">

        {/* TABS */}
        <div className="flex gap-1 bg-gray-100 p-1 rounded-xl mb-5 print:hidden">
          {tabViews.map(t => (
            <button
              key={t.key}
              onClick={() => setView(t.key)}
              className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-all ${
                view === t.key
                  ? 'bg-white text-[#0d2b5e] shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* STAT CARDS */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {/* Latest */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 border-l-4 border-l-[#0d2b5e]">
            <p className="text-gray-400 text-[9px] font-bold uppercase tracking-widest mb-2">ค่าล่าสุด · Latest AQI</p>
            <p className="text-5xl font-black leading-none mb-2" style={{ color: getAqiColor(summary.latest) }}>
              {summary.latest}
            </p>
            <span
              className="text-[10px] font-semibold px-2 py-0.5 rounded text-white"
              style={{ background: getAqiColor(summary.latest) }}
            >
              {getAqiText(summary.latest)}
            </span>
            <p className="text-gray-400 text-[9px] mt-2">ดัชนีคุณภาพอากาศ (AQI)</p>
          </div>

          {/* Average */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 border-l-4 border-l-[#c8a84b]">
            <p className="text-gray-400 text-[9px] font-bold uppercase tracking-widest mb-2">ค่าเฉลี่ย · Period Avg.</p>
            <p className="text-5xl font-black leading-none mb-2" style={{ color: getAqiColor(summary.average) }}>
              {summary.average}
            </p>
            <span
              className="text-[10px] font-semibold px-2 py-0.5 rounded text-white"
              style={{ background: getAqiColor(summary.average) }}
            >
              {getAqiText(summary.average)}
            </span>
            <p className="text-gray-400 text-[9px] mt-2">เฉลี่ยตามช่วงเวลาที่เลือก</p>
          </div>
        </div>

        {/* ALERT */}
        <div className={`flex gap-3 items-start p-3.5 rounded-xl border mb-4 ${alert.wrap}`}>
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${alert.icon}`}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <p className={`text-xs font-bold mb-0.5 ${alert.title}`}>ข้อแนะนำด้านสุขภาพ</p>
            <p className={`text-xs leading-relaxed ${alert.text}`}>{getHealthAdvice(summary.latest)}</p>
          </div>
        </div>

        {/* CHART */}
        <div className="bg-gray-50 border border-gray-100 rounded-xl p-4 mb-4">
          <div className="flex justify-between items-center mb-3">
            <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">
              {view === 'daily' ? 'ข้อมูลรายชั่วโมง' : view === 'monthly' ? 'ข้อมูลรายวัน' : 'ข้อมูลรายเดือน'}
            </p>
            <p className="text-[10px] text-gray-400">หน่วย: AQI</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 4, left: -28, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#9ca3af"
                  fontSize={9}
                  tickLine={false}
                  axisLine={false}
                  interval={view === 'daily' ? 1 : 0}
                  angle={view === 'daily' ? -45 : 0}
                  textAnchor={view === 'daily' ? 'end' : 'middle'}
                />
                <YAxis stroke="#9ca3af" fontSize={9} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(0,0,0,0.03)' }} />
                <Bar dataKey="aqi" radius={[4, 4, 0, 0]} maxBarSize={view === 'daily' ? 28 : 48}>
                  {chartData.map((entry, i) => (
                    <Cell key={i} fill={getAqiColor(entry.aqi)} fillOpacity={0.9} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* LEGEND */}
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {[
            { color: "#2563eb", range: "0–25", label: "ดีมาก" },
            { color: "#16a34a", range: "26–50", label: "ดี" },
            { color: "#eab308", range: "51–100", label: "ปานกลาง" },
            { color: "#f97316", range: "101–200", label: "เริ่มมีผลกระทบ" },
            { color: "#dc2626", range: "201+", label: "อันตราย" },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full" style={{ background: item.color }} />
              <span className="text-[10px] text-gray-500 font-medium">{item.range} {item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* FOOTER */}
      <div className="bg-gray-50 border-t border-gray-100 px-6 py-3 flex justify-between items-center">
        <p className="text-[9px] text-gray-400 font-semibold uppercase tracking-wider">
          © 2569 ระบบตรวจวัดคุณภาพอากาศ จังหวัดยโสธร
        </p>
        <p className="text-[9px] text-gray-400 font-semibold uppercase tracking-wider">
          UPDATED: {new Date().toLocaleString('th-TH')}
        </p>
      </div>
    </div>
  );
}