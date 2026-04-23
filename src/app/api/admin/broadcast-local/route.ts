import { NextResponse } from 'next/server';
import { prisma } from '../../../.././lib/prisma'; // เช็ค Path ให้ตรงนะครับ

export async function POST(request: Request) {
  try {
    const { latitude, longitude, radiusMeters, message } = await request.json();

    if (!latitude || !longitude) {
      return NextResponse.json({ success: false, error: "ขาดข้อมูลพิกัดศูนย์กลาง" }, { status: 400 });
    }

    // 🔍 ใช้ PostGIS หารายชื่อ LineUser ที่มีพิกัดอยู่ในรัศมี (เช่น 2000 เมตร)
    // แปลง latitude, longitude ที่เก็บไว้เป็น geography บนหน้างานเพื่อความชัวร์
    const usersInArea = await prisma.$queryRaw<any[]>`
      SELECT "lineUserId", "displayName" 
      FROM "line_users"
      WHERE "latitude" IS NOT NULL AND "longitude" IS NOT NULL
      AND ST_DWithin(
        ST_SetSRID(ST_MakePoint("longitude", "latitude"), 4326)::geography,
        ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography,
        ${radiusMeters}
      )
    `;

    if (usersInArea.length === 0) {
      return NextResponse.json({ success: true, count: 0, message: "ไม่มีผู้ใช้ที่ลงทะเบียนในรัศมีนี้" });
    }

    const userIds = usersInArea.map(u => u.lineUserId);

    // 📢 ยิง LINE Multicast (เปิดคอมเมนต์เมื่อพร้อมเชื่อม LINE จริง)
    /*
    await fetch('https://api.line.me/v2/bot/message/multicast', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.LINE_CHANNEL_ACCESS_TOKEN}`
      },
      body: JSON.stringify({
        to: userIds,
        messages: [{ type: 'text', text: message }]
      })
    });
    */

    return NextResponse.json({ 
      success: true, 
      count: usersInArea.length, 
      message: `จำลองการส่งแจ้งเตือนสำเร็จ (พบผู้ใช้ ${usersInArea.length} คนในพื้นที่)` 
    });

  } catch (error: any) {
    console.error("Broadcast Local Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}