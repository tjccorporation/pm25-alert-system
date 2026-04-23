import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/prisma';

export async function GET() {
  try {
    const logs = await prisma.pm25Log.findMany({
      where: { stationId: "ubon_air4thai", isSummary: false },
      orderBy: { recordedAt: 'desc' },
      take: 24,
    });

    // ถ้าไม่มีข้อมูลเลย ให้ส่ง success: true แต่ data ว่าง เพื่อไม่ให้หน้าเว็บขึ้น Error Invalid
    if (!logs || logs.length === 0) {
      return NextResponse.json({ 
        success: true, 
        data: { daily: [], monthly: [], yearly: [] } 
      });
    }

    const formattedData = logs.map(log => ({
      recordedAt: log.recordedAt,
      aqiValue: log.aqiValue || 0, // ป้องกันค่า null
      pm25Value: log.pm25Value || 0,
      pm10Value: log.pm10Value || 0
    })).reverse();

    return NextResponse.json({
      success: true,
      data: {
        daily: formattedData,
        monthly: formattedData,
        yearly: formattedData,
      }
    });
  } catch (error: any) {
    console.error("Stats Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}