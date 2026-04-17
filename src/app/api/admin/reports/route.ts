import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

export async function GET() {
  try {
    // ดึงข้อมูลการแจ้งเหตุทั้งหมด เรียงจากใหม่ไปเก่า
    const reports = await prisma.disasterReport.findMany({
      orderBy: {
        createdAt: 'desc',
      },
    });

    return NextResponse.json({ 
      success: true, 
      data: reports 
    });
  } catch (error: any) {
    console.error("Fetch Reports Error:", error);
    return NextResponse.json({ 
      success: false, 
      error: "ไม่สามารถดึงข้อมูลได้" 
    }, { status: 500 });
  }
}