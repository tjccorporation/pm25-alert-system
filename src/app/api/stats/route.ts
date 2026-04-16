import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/prisma';

export async function GET() {
  try {
    const logs = await prisma.pm25Log.findMany({
      orderBy: { recordedAt: 'asc' }
    });

    if (!logs || logs.length === 0) {
      return NextResponse.json({ success: true, data: { daily: [], monthly: [], yearly: [] } });
    }

    const thaiMonths = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

    // --- 📊 ข้อมูลรายวัน (โชว์ 24 จุดล่าสุดเพื่อให้เห็นกราฟรายชั่วโมง) ---
    const recentLogs = await prisma.pm25Log.findMany({
      take: 24,
      orderBy: { recordedAt: 'desc' },
    });

    const daily = recentLogs.reverse().map((log: any) => ({
      label: new Date(log.recordedAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
      aqi: log.aqiValue,
    }));

    // ฟังก์ชันช่วยจัดกลุ่ม (Grouping)
    const groupBy = (array: any[], keyFn: any) => {
      return array.reduce((result, item) => {
        const key = keyFn(item);
        if (!result[key]) result[key] = [];
        result[key].push(item);
        return result;
      }, {});
    };

    // --- 📊 ข้อมูลรายเดือน (เฉลี่ยรายวัน) ---
    const monthlyGroup = groupBy(logs, (log: any) => {
      const d = new Date(log.recordedAt);
      return `${d.getDate()} ${thaiMonths[d.getMonth()]}`;
    });

    let monthly = Object.keys(monthlyGroup).map(key => {
      const items = monthlyGroup[key];
      const avgAqi = items.reduce((sum: number, item: any) => sum + item.aqiValue, 0) / items.length;
      return { label: key, aqi: Math.round(avgAqi), dateObj: items[0].recordedAt };
    }).slice(-30);

    // --- 📊 ข้อมูลรายปี (เฉลี่ยรายเดือน) ---
    const yearlyGroup = groupBy(logs, (log: any) => {
      const d = new Date(log.recordedAt);
      return `${thaiMonths[d.getMonth()]} ${d.getFullYear() + 543}`;
    });

    const yearly = Object.keys(yearlyGroup).map(key => {
      const items = yearlyGroup[key];
      const avgAqi = items.reduce((sum: number, item: any) => sum + item.aqiValue, 0) / items.length;
      return { label: key.split(' ')[0], aqi: Math.round(avgAqi) };
    });

    return NextResponse.json({ success: true, data: { daily, monthly, yearly } });

  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}