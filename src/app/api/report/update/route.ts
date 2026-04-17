import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

export async function PATCH(req: Request) {
  try {
    const { reportId, status, updateNote } = await req.json();
    const LINE_TOKEN = process.env.LINE_ACCESS_TOKEN;

    // 1. อัปเดตใน Database
    const report = await prisma.disasterReport.update({
      where: { id: reportId },
      data: { status, updateNote },
      include: { user: true }
    });

    // 2. 🚀 ส่ง Push Message หาชาวบ้านรายคน
    const statusMap: any = {
      'processing': '🏗️ กำลังดำเนินการ',
      'completed': '✅ ดำเนินการเสร็จสิ้น',
      'rejected': '❌ ปฏิเสธการแจ้งเหตุ'
    };

    if (report.user?.lineUserId) {
      await fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${LINE_TOKEN}`
        },
        body: JSON.stringify({
          to: report.user.lineUserId,
          messages: [{
            type: 'text',
            text: `🔔 อัปเดตสถานะการแจ้งเหตุ!\n\nเรื่อง: ${report.type}\nสถานะ: ${statusMap[status]}\nบันทึกจากเจ้าหน้าที่: ${updateNote || '-'}\n\nขอบคุณที่แจ้งเหตุเพื่อให้เราดูแลชุมชนครับ`
          }]
        })
      });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message });
  }
}