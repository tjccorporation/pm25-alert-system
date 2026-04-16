import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/prisma';

export async function GET() {
  try {
    // ดึงข้อมูลประวัติฝุ่นทั้งหมด เรียงจากเก่าไปใหม่
    const logs = await prisma.pm25Log.findMany({
      orderBy: { recordedAt: 'asc' }
    });

    if (!logs || logs.length === 0) {
      return NextResponse.json({ 
        success: true, 
        data: { daily: [], monthly: [], yearly: [] } 
      });
    }

    const groupBy = (array: any[], keyFn: any) => {
      return array.reduce((result, item) => {
        const key = keyFn(item);
        if (!result[key]) result[key] = [];
        result[key].push(item);
        return result;
      }, {});
    };

    const thaiMonths = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

    // --- 📊 ข้อมูลรายวัน (Daily) ---
    const dailyGroup = groupBy(logs, (log: any) => {
      const d = new Date(log.recordedAt);
      return `${d.getDate()} ${thaiMonths[d.getMonth()]}`;
    });
    
    let daily = Object.keys(dailyGroup).map(key => {
      const items = dailyGroup[key];
      const avgAqi = items.reduce((sum: number, item: any) => sum + item.aqiValue, 0) / items.length;
      return { label: key, aqi: Math.round(avgAqi), dateObj: items[0].recordedAt };
    });
    // เรียงตามวันที่ แล้วเอา 14 วันล่าสุด (ไม่ตัด dateObj ทิ้งแล้ว เพื่อแก้ TS Error)
    daily.sort((a, b) => new Date(a.dateObj).getTime() - new Date(b.dateObj).getTime());
    daily = daily.slice(-14);

    // --- 📊 ข้อมูลรายเดือน (Monthly) ---
    const monthlyGroup = groupBy(logs, (log: any) => {
      const d = new Date(log.recordedAt);
      return `${thaiMonths[d.getMonth()]} ${d.getFullYear() + 543}`;
    });

    let monthly = Object.keys(monthlyGroup).map(key => {
      const items = monthlyGroup[key];
      const avgAqi = items.reduce((sum: number, item: any) => sum + item.aqiValue, 0) / items.length;
      return { label: key.split(' ')[0], aqi: Math.round(avgAqi), dateObj: items[0].recordedAt };
    });
    monthly.sort((a, b) => new Date(a.dateObj).getTime() - new Date(b.dateObj).getTime());

    // --- 📊 ข้อมูลรายปี (Yearly) ---
    const yearlyGroup = groupBy(logs, (log: any) => {
      const d = new Date(log.recordedAt);
      return `ปี ${d.getFullYear() + 543}`;
    });

    const yearly = Object.keys(yearlyGroup).map(key => {
      const items = yearlyGroup[key];
      const avgAqi = items.reduce((sum: number, item: any) => sum + item.aqiValue, 0) / items.length;
      return { label: key, aqi: Math.round(avgAqi) };
    });

    return NextResponse.json({ 
      success: true, 
      data: { daily, monthly, yearly } 
    });

  } catch (error: any) {
    console.error("Stats API Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}