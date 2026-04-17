import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma'; // เช็ค path ให้ตรงกับโปรเจกต์ของคุณด้วยนะครับ

export async function POST(req: Request) { return handleRequest(req); }
export async function PATCH(req: Request) { return handleRequest(req); }

async function handleRequest(req: Request) {
  try {
    const body = await req.json();
    
    // ดักจับทั้งคำว่า reportId และ id
    const targetId = body.reportId || body.id; 
    
    if (!targetId) {
      return NextResponse.json({ success: false, error: "ไม่พบรหัสการแจ้งเหตุ" }, { status: 400 });
    }

    const LINE_TOKEN = process.env.LINE_ACCESS_TOKEN;

    // 1. อัปเดตสถานะล่าสุดในตารางหลัก (DisasterReport)
    const report = await prisma.disasterReport.update({
      where: { id: targetId },
      data: { status: body.status, updateNote: body.updateNote },
      include: { user: true }
    });

    // ✨ 2. สร้างประวัติการอัปเดต (ทำให้มี Timeline เก็บไว้ดูย้อนหลังได้เรื่อยๆ)
    // หมายเหตุ: โค้ดตรงนี้จะทำงานได้ คุณต้องเพิ่ม model ReportUpdate ใน schema.prisma แล้วนะครับ
    await prisma.reportUpdate.create({
      data: {
        reportId: targetId,
        status: body.status,
        note: body.updateNote || ""
      }
    });

    // 3. 🚀 ส่ง Push Message หาชาวบ้านรายคน
    const statusMap: any = {
      'processing': '🏗️ กำลังดำเนินการ',
      'completed': '✅ ดำเนินการเสร็จสิ้น',
      'rejected': '❌ ปฏิเสธการแจ้งเหตุ'
    };

    // เช็คว่ามี LINE ID ของคนแจ้งไหม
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
            text: `🔔 อัปเดตสถานะการแจ้งเหตุ!\n\nเรื่อง: ${report.type}\nสถานะ: ${statusMap[body.status] || body.status}\nบันทึกจากเจ้าหน้าที่: ${body.updateNote || '-'}\n\nขอบคุณที่แจ้งเหตุเพื่อให้เราดูแลชุมชนครับ`
          }]
        })
      });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Update Error:", error); 
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}