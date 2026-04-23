"use client";

import { useState, useEffect, useCallback } from 'react';
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar, 
  XAxis, YAxis, Tooltip, ResponsiveContainer, 
  CartesianGrid, ReferenceLine, Legend, ComposedChart
} from 'recharts';

type AqiData = {
  label: string;
  aqi: number;
  pm25?: number;
  pm10?: number;
  isCurrent?: boolean;
};

type ViewKey = 'daily' | 'monthly' | 'yearly';

function thaiFullDateTimeString(date: Date): string {
  return date.toLocaleString('th-TH', {
    timeZone: 'Asia/Bangkok',
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

const getAqiColor = (aqi: number): string => {
  if (aqi <= 50)  return '#0ea5e9'; 
  if (aqi <= 100) return '#22c55e'; 
  if (aqi <= 150) return '#f59e0b'; 
  if (aqi <= 200) return '#f97316'; 
  return '#ef4444'; 
};

const getAqiText = (aqi: number): string => {
  if (aqi <= 50)  return 'ดีเยี่ยม';
  if (aqi <= 100) return 'ดี';
  if (aqi <= 150) return 'ปานกลาง';
  if (aqi <= 200) return 'มีผลกระทบ';
  return 'อันตราย';
};

const getAqiIcon = (aqi: number): string => {
  if (aqi <= 50)  return '✓';
  if (aqi <= 100) return '○';
  if (aqi <= 150) return '△';
  if (aqi <= 200) return '!';
  return '⚠';
};

const AQI_LEVELS = [
  {
    min: 0, max: 50, level: 'ดีเยี่ยม', color: '#0ea5e9', bgColor: '#e0f2fe',
    desc: 'คุณภาพอากาศอยู่ในเกณฑ์ดีเยี่ยม',
    advice: {
      general: ['ทำกิจกรรมกลางแจ้งได้ตามปกติ', 'เหมาะสำหรับการออกกำลังกาย'],
      sensitive: ['ไม่มีข้อจำกัดในการทำกิจกรรม']
    }
  },
  {
    min: 51, max: 100, level: 'ดี', color: '#22c55e', bgColor: '#dcfce7',
    desc: 'คุณภาพอากาศอยู่ในเกณฑ์ดี',
    advice: {
      general: ['สามารถทำกิจกรรมกลางแจ้งได้ตามปกติ'],
      sensitive: ['ผู้ที่มีความไวต่อมลพิษทางอากาศควรระมัดระวังเล็กน้อย']
    }
  },
  {
    min: 101, max: 150, level: 'ปานกลาง', color: '#f59e0b', bgColor: '#fef3c7',
    desc: 'คุณภาพอากาศอยู่ในระดับปานกลาง',
    advice: {
      general: ['ประชาชนทั่วไปสามารถทำกิจกรรมได้ตามปกติ'],
      sensitive: ['กลุ่มเสี่ยงควรลดกิจกรรมกลางแจ้งที่ใช้แรงมาก', 'ควรสวมหน้ากากอนามัย']
    }
  },
  {
    min: 151, max: 200, level: 'มีผลกระทบต่อสุขภาพ', color: '#f97316', bgColor: '#ffedd5',
    desc: 'เริ่มมีผลกระทบต่อสุขภาพ',
    advice: {
      general: ['ลดกิจกรรมกลางแจ้งที่ใช้แรงมาก', 'สวมหน้ากากอนามัยเมื่อออกนอกอาคาร'],
      sensitive: ['หลีกเลี่ยงกิจกรรมกลางแจ้ง', 'สวมหน้ากาก N95', 'ปรึกษาแพทย์หากมีอาการ']
    }
  },
  {
    min: 201, max: 9999, level: 'อันตราย', color: '#ef4444', bgColor: '#fee2e2',
    desc: 'อันตรายต่อสุขภาพ',
    advice: {
      general: ['งดกิจกรรมกลางแจ้งทั้งหมด', 'อยู่ในอาคารและปิดหน้าต่าง', 'สวมหน้ากาก N95 ตลอดเวลา'],
      sensitive: ['อยู่ในที่ร่มตลอดเวลา', 'ใช้เครื่องฟอกอากาศ', 'พบแพทย์หากมีอาการผิดปกติ']
    }
  }
];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  const data = payload[0].payload;
  const aqi = data.aqi || 0;
  const color = getAqiColor(aqi);
  
  return (
    <div className="bg-white rounded-xl shadow-2xl border-2" style={{ borderColor: color }}>
      <div className="px-4 py-2 rounded-t-xl text-white font-bold text-sm" style={{ backgroundColor: color }}>
        {label}
      </div>
      <div className="p-4 space-y-2">
        <div className="flex items-center justify-between gap-6">
          <span className="text-xs font-semibold text-gray-600">US-AQI</span>
          <span className="text-2xl font-black" style={{ color }}>{aqi}</span>
        </div>
        <div className="flex items-center justify-between gap-6 pt-2 border-t">
          <span className="text-xs font-semibold text-gray-600">PM2.5</span>
          <span className="text-lg font-bold text-gray-800">{data.pm25 || 0} <span className="text-xs">µg/m³</span></span>
        </div>
        <div className="flex items-center justify-between gap-6">
          <span className="text-xs font-semibold text-gray-600">PM10</span>
          <span className="text-lg font-bold text-gray-800">{data.pm10 || 0} <span className="text-xs">µg/m³</span></span>
        </div>
        <div className="pt-2 border-t">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold text-white" style={{ backgroundColor: color }}>
            {getAqiText(aqi)}
          </span>
        </div>
      </div>
    </div>
  );
};

export default function Pm25Dashboard() {
  const [view, setView] = useState<ViewKey>('daily');
  const [chartData, setChartData] = useState<AqiData[]>([]);
  const [summary, setSummary] = useState({ latest: 0, average: 0, latestPm25: 0, latestPm10: 0, max: 0, min: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [thaiClock, setThaiClock] = useState('');
  const [chartType, setChartType] = useState<'line' | 'bar' | 'area'>('line');

  const [dbData, setDbData] = useState<Record<ViewKey, AqiData[]>>({
    daily: [], monthly: [], yearly: [],
  });

  useEffect(() => {
    const tick = () => setThaiClock(thaiFullDateTimeString(new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const fetchStats = useCallback(() => {
    setIsLoading(true);
    const timestamp = new Date().getTime();
    
    fetch(`/api/stats?t=${timestamp}`, { 
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' }
    })
      .then(async r => {
        if (!r.ok) throw new Error(`HTTP Error ${r.status}`);
        return r.json();
      })
      .then(result => {
        if (result.success && result.data && result.data.daily) {
          const formatToChartData = (dataArray: any[]): AqiData[] => {
            return dataArray.map((item: any) => {
              const d = new Date(item.recordedAt || item.time || new Date());
              return {
                label: `${d.getHours().toString().padStart(2, '0')}:00`,
                aqi: Number(item.aqiValue || item.aqi || 0),
                pm25: Number(item.pm25Value || item.pm25 || 0),
                pm10: Number(item.pm10Value || item.pm10 || 0)
              };
            });
          };

          setDbData({
            daily: formatToChartData(result.data.daily),
            monthly: formatToChartData(result.data.monthly || result.data.daily),
            yearly: formatToChartData(result.data.yearly || result.data.daily),
          });
        }
      })
      .catch((err) => console.error("Fetch Error:", err))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);
  
  useEffect(() => {
    if (isLoading) return;
    
    const sourceData = dbData[view];
    
    if (!sourceData || sourceData.length === 0) {
      setChartData([]);
      setSummary({ latest: 0, average: 0, latestPm25: 0, latestPm10: 0, max: 0, min: 0 });
      return;
    }

    let data = sourceData.map(item => ({ ...item }));
    const latestItem = data[data.length - 1];
    
    if (view === 'daily') {
      const now = new Date();
      const hour = now.toLocaleTimeString('th-TH', { 
        timeZone: 'Asia/Bangkok', 
        hour: '2-digit', 
        hour12: false 
      });
      const currentThaiHour = `${hour}:00`;
      
      if (latestItem.label !== currentThaiHour) {
        data = data.map(d => ({ ...d, isCurrent: false }));
        data.push({
          label: currentThaiHour,
          aqi: latestItem.aqi,
          pm25: latestItem.pm25,
          pm10: latestItem.pm10,
          isCurrent: true
        });
        
        if (data.length > 24) {
          data.shift();
        }
      } else {
        data[data.length - 1].isCurrent = true;
      }
    }

    const aqiValues = data.map(d => d.aqi || 0).filter(v => v > 0);
    
    setChartData(data);
    setSummary({
      latest: latestItem.aqi || 0,
      latestPm25: latestItem.pm25 || 0,
      latestPm10: latestItem.pm10 || 0,
      average: Math.round(aqiValues.reduce((s, v) => s + v, 0) / (aqiValues.length || 1)),
      max: Math.max(...aqiValues, 0),
      min: Math.min(...aqiValues.filter(v => v > 0), 0)
    });
  }, [view, dbData, isLoading]);

  const tabViews: { key: ViewKey; label: string; icon: string }[] = [
    { key: 'daily',   label: 'รายชั่วโมง (24 ชม.)', icon: '⏰' },
    { key: 'monthly', label: 'รายวัน (30 วัน)', icon: '📅' },
    { key: 'yearly',  label: 'รายเดือน (12 เดือน)', icon: '📊' },
  ];

  const currentLevel = AQI_LEVELS.find(l => summary.latest >= l.min && summary.latest <= l.max);
  const currentLabel = chartData.find(d => d.isCurrent)?.label;

  if (isLoading && chartData.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-sky-50 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-blue-900 font-semibold">กำลังโหลดข้อมูล...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-sky-50">
      {/* GOVERNMENT HEADER */}
      <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-blue-900 border-b-4 border-yellow-400 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-16 h-16 bg-white rounded-lg flex items-center justify-center shadow-lg">
              <div className="w-12 h-12 bg-blue-900 rounded-md flex items-center justify-center">
                <span className="text-white font-black text-xl">PCD</span>
              </div>
            </div>
            <div>
              <h1 className="text-white text-2xl md:text-3xl font-bold leading-tight">
                ระบบติดตามคุณภาพอากาศ PM2.5
              </h1>
              <p className="text-blue-200 text-sm md:text-base mt-1">
                กรมควบคุมมลพิษ กระทรวงทรัพยากรธรรมชาติและสิ่งแวดล้อม
              </p>
            </div>
          </div>
          
          <div className="bg-blue-800/50 backdrop-blur-sm rounded-lg px-4 py-3 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-blue-100 text-sm">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span className="font-semibold">สถานี: ศูนย์ OTOP จังหวัดอุบลราชธานี</span>
            </div>
            <div className="flex items-center gap-2 text-blue-100 text-sm font-mono">
              <span>🕐</span>
              <span>{thaiClock}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        
        {/* MAIN STATUS CARD */}
        <div className="bg-white rounded-2xl shadow-xl border-2" style={{ borderColor: currentLevel?.color || '#64748b' }}>
          <div className="p-6 md:p-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Current AQI */}
              <div className="lg:col-span-2">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-gray-700 mb-1">ค่า US-AQI ปัจจุบัน</h2>
                    <p className="text-sm text-gray-500">อัปเดตทุก 1 ชั่วโมง</p>
                  </div>
                  {currentLabel && (
                    <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-bold">
                      {currentLabel}
                    </span>
                  )}
                </div>
                
                <div className="flex items-end gap-6 mb-6">
                  <div>
                    <div className="text-7xl md:text-8xl font-black leading-none" style={{ color: currentLevel?.color }}>
                      {summary.latest}
                    </div>
                    <div className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-full text-white font-bold" style={{ backgroundColor: currentLevel?.color }}>
                      <span className="text-xl">{getAqiIcon(summary.latest)}</span>
                      <span>{currentLevel?.level}</span>
                    </div>
                  </div>
                  
                  <div className="flex-1 space-y-3 pb-4">
                    <div className="flex items-center justify-between p-3 bg-gradient-to-r from-cyan-50 to-blue-50 rounded-lg border border-cyan-200">
                      <span className="text-sm font-semibold text-gray-700">PM2.5</span>
                      <span className="text-2xl font-black text-cyan-600">{summary.latestPm25} <span className="text-xs font-normal">µg/m³</span></span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-gradient-to-r from-sky-50 to-indigo-50 rounded-lg border border-sky-200">
                      <span className="text-sm font-semibold text-gray-700">PM10</span>
                      <span className="text-2xl font-black text-sky-600">{summary.latestPm10} <span className="text-xs font-normal">µg/m³</span></span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-lg" style={{ backgroundColor: currentLevel?.bgColor }}>
                  <p className="text-sm font-semibold" style={{ color: currentLevel?.color }}>
                    {currentLevel?.desc}
                  </p>
                </div>
              </div>

              {/* Statistics */}
              <div className="space-y-4">
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-5 border border-blue-200">
                  <div className="text-xs font-bold text-blue-600 mb-2 uppercase tracking-wide">ค่าเฉลี่ย</div>
                  <div className="text-4xl font-black text-blue-900">{summary.average}</div>
                  <div className="text-xs text-blue-600 mt-1">{view === 'daily' ? '24 ชั่วโมง' : view === 'monthly' ? '30 วัน' : '12 เดือน'}</div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gradient-to-br from-rose-50 to-red-50 rounded-xl p-4 border border-rose-200">
                    <div className="text-xs font-bold text-rose-600 mb-1 uppercase">สูงสุด</div>
                    <div className="text-2xl font-black text-rose-900">{summary.max}</div>
                  </div>
                  <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-xl p-4 border border-emerald-200">
                    <div className="text-xs font-bold text-emerald-600 mb-1 uppercase">ต่ำสุด</div>
                    <div className="text-2xl font-black text-emerald-900">{summary.min}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CHART SECTION */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-200">
          <div className="p-6 md:p-8">
            
            {/* Controls */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
              
              {/* View Tabs */}
              <div className="flex gap-2 bg-gray-100 p-1.5 rounded-xl w-full lg:w-auto overflow-x-auto">
                {tabViews.map(t => (
                  <button
                    key={t.key}
                    onClick={() => setView(t.key)}
                    className={`px-4 py-2.5 rounded-lg text-sm font-bold whitespace-nowrap transition-all ${
                      view === t.key 
                        ? 'bg-blue-600 text-white shadow-md' 
                        : 'text-gray-600 hover:bg-white hover:text-blue-600'
                    }`}
                  >
                    <span className="mr-2">{t.icon}</span>
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Chart Type */}
              <div className="flex gap-2 bg-gray-100 p-1.5 rounded-xl">
                <button
                  onClick={() => setChartType('line')}
                  className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                    chartType === 'line' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-white'
                  }`}
                >
                  📈 เส้นกราฟ
                </button>
                <button
                  onClick={() => setChartType('area')}
                  className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                    chartType === 'area' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-white'
                  }`}
                >
                  📊 พื้นที่
                </button>
                <button
                  onClick={() => setChartType('bar')}
                  className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                    chartType === 'bar' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-white'
                  }`}
                >
                  📊 แท่ง
                </button>
              </div>
            </div>

            {/* Chart */}
            <div className="bg-gradient-to-br from-gray-50 to-blue-50/30 rounded-xl p-4 md:p-6 border border-gray-200">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={400}>
                  <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: view === 'daily' ? 40 : 10 }}>
                    <defs>
                      <linearGradient id="aqiGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1}/>
                      </linearGradient>
                    </defs>
                    
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                    
                    <XAxis
                      dataKey="label"
                      stroke="#6b7280"
                      fontSize={11}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5db', strokeWidth: 2 }}
                      interval={view === 'daily' ? 2 : 0}
                      angle={view === 'daily' ? -45 : 0}
                      textAnchor={view === 'daily' ? 'end' : 'middle'}
                      height={view === 'daily' ? 60 : 40}
                    />
                    
                    <YAxis
                      stroke="#6b7280"
                      fontSize={11}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5db', strokeWidth: 2 }}
                      domain={[0, 'auto']}
                      label={{ value: 'US-AQI', angle: -90, position: 'insideLeft', style: { fontSize: 12, fontWeight: 600, fill: '#6b7280' } }}
                    />
                    
                    <ReferenceLine y={50} stroke="#22c55e" strokeDasharray="5 5" strokeWidth={2} />
                    <ReferenceLine y={100} stroke="#f59e0b" strokeDasharray="5 5" strokeWidth={2} />
                    <ReferenceLine y={150} stroke="#f97316" strokeDasharray="5 5" strokeWidth={2} />
                    <ReferenceLine y={200} stroke="#ef4444" strokeDasharray="5 5" strokeWidth={2} />
                    
                    <Tooltip content={<CustomTooltip />} />
                    
                    {chartType === 'line' && (
                      <Line
                        type="monotone"
                        dataKey="aqi"
                        stroke="#3b82f6"
                        strokeWidth={3}
                        dot={{ fill: '#3b82f6', r: 4 }}
                        activeDot={{ r: 6, fill: '#1e40af' }}
                      />
                    )}
                    
                    {chartType === 'area' && (
                      <Area
                        type="monotone"
                        dataKey="aqi"
                        stroke="#3b82f6"
                        strokeWidth={3}
                        fill="url(#aqiGradient)"
                      />
                    )}
                    
                    {chartType === 'bar' && (
                      <Bar
                        dataKey="aqi"
                        fill="#3b82f6"
                        radius={[8, 8, 0, 0]}
                        maxBarSize={50}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-96 flex items-center justify-center">
                  <div className="text-center text-gray-400">
                    <div className="text-6xl mb-4">📭</div>
                    <p className="font-semibold">ไม่มีข้อมูลในขณะนี้</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* HEALTH ADVICE */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-200">
          <div className="p-6 md:p-8">
            <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-3">
              <span className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center text-xl">📋</span>
              คำแนะนำด้านสุขภาพ
            </h2>

            <div className="space-y-4">
              {AQI_LEVELS.map((level, idx) => {
                const isActive = summary.latest >= level.min && summary.latest <= level.max;
                
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border-2 transition-all ${
                      isActive
                        ? 'shadow-lg scale-[1.02]'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{
                      borderColor: isActive ? level.color : '#e5e7eb',
                      backgroundColor: isActive ? level.bgColor : '#ffffff'
                    }}
                  >
                    <div className="p-5 md:p-6">
                      <div className="flex items-start gap-4">
                        <div
                          className="w-12 h-12 rounded-lg flex items-center justify-center text-white text-xl font-black flex-shrink-0"
                          style={{ backgroundColor: level.color }}
                        >
                          {getAqiIcon(level.max)}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="text-lg font-bold" style={{ color: level.color }}>
                              {level.level}
                            </h3>
                            <span className="text-xs font-bold text-gray-500">
                              AQI: {level.min}-{level.max === 9999 ? '300+' : level.max}
                            </span>
                            {isActive && (
                              <span className="ml-auto px-3 py-1 bg-blue-600 text-white rounded-full text-xs font-bold whitespace-nowrap">
                                ● ระดับปัจจุบัน
                              </span>
                            )}
                          </div>
                          
                          <p className="text-sm text-gray-700 font-medium mb-4">{level.desc}</p>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="bg-white/50 rounded-lg p-4 border" style={{ borderColor: level.color + '40' }}>
                              <h4 className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
                                <span>👥</span> ประชาชนทั่วไป
                              </h4>
                              <ul className="space-y-1.5">
                                {level.advice.general.map((text, i) => (
                                  <li key={i} className="text-sm text-gray-600 flex items-start gap-2">
                                    <span className="text-blue-600 mt-0.5">•</span>
                                    <span>{text}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                            
                            <div className="bg-white/50 rounded-lg p-4 border" style={{ borderColor: level.color + '40' }}>
                              <h4 className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
                                <span>⚕️</span> กลุ่มเสี่ยง
                              </h4>
                              <ul className="space-y-1.5">
                                {level.advice.sensitive.map((text, i) => (
                                  <li key={i} className="text-sm text-gray-600 flex items-start gap-2">
                                    <span className="text-orange-600 mt-0.5">•</span>
                                    <span>{text}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6 text-center">
          <div className="flex flex-col md:flex-row items-center justify-center gap-2 text-sm text-gray-600">
            <span className="font-semibold">ข้อมูลจาก:</span>
            <span>กรมควบคุมมลพิษ (PCD) กระทรวงทรัพยากรธรรมชาติและสิ่งแวดล้อม</span>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            เกณฑ์ US-AQI (United States Air Quality Index) · อัปเดตทุกชั่วโมง
          </p>
        </div>
      </div>
    </div>
  );
}