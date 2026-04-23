import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma'; // เช็ค path ให้ตรงกับเครื่องคุณ

export async function GET() {
  try {
    // ดึงข้อมูล 50 รายการล่าสุด เรียงจากใหม่ไปเก่า
    const reports = await prisma.disasterReport.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50, 
      select: {
        id: true,
        type: true,
        locationDetails: true,
        status: true,
        createdAt: true,
        reporterName: true
      }
    });

    return NextResponse.json({ success: true, data: reports });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}