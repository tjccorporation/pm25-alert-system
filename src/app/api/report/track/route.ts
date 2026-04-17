import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');

  if (!userId) return NextResponse.json({ error: "No user ID" }, { status: 400 });

  const reports = await prisma.disasterReport.findMany({
    where: { userId: userId },
    orderBy: { createdAt: 'desc' },
    take: 5 // ดึงมาแค่ 5 รายการล่าสุด
  });

  return NextResponse.json({ success: true, reports });
}