import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/prisma';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { userId, reporterName, reporterPhone, type, description, locationDetails, lat, lng, imageUrl } = body;

    // ✨ ตรวจสอบว่าพิกัดถูกส่งมาจริงไหม
    if (!lat || !lng) {
      return NextResponse.json({ success: false, error: "Missing coordinates" }, { status: 400 });
    }

    // ✨ ใช้ ExecuteRaw เพื่อบันทึกลงฟิลด์ Geography (PostGIS)
    // หมายเหตุ: ชื่อคอลัมน์ใน "" ต้องตรงกับใน Prisma Schema/Database เป๊ะๆ
    await prisma.$executeRaw`
      INSERT INTO "disaster_reports" (
        "id", 
        "userId", 
        "reporterName", 
        "reporterPhone", 
        "type", 
        "description", 
        "locationDetails", 
        "latitude", 
        "longitude", 
        "location", 
        "imageUrl", 
        "status", 
        "createdAt", 
        "updatedAt"
      )
      VALUES (
        gen_random_uuid(), 
        ${userId || null},  // 👈 แก้เป็นแบบนี้ครับ เพื่อเปลี่ยนค่าว่าง ("") ให้เป็น null
        ${reporterName}, 
        ${reporterPhone}, 
        ${type}, 
        ${description}, 
        ${locationDetails}, 
        ${parseFloat(lat)}, 
        ${parseFloat(lng)}, 
        ST_SetSRID(ST_MakePoint(${parseFloat(lng)}, ${parseFloat(lat)}), 4326)::geography, 
        ${imageUrl || null}, 
        'pending', 
        NOW(), 
        NOW()
      )
    `;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    // 🚩 พิมพ์ Error ออกมาดูที่ Terminal ของคุณ (ตัวที่รัน npm run dev หรือ vercel logs)
    console.error("❌ SQL Insert Error:", error.message);
    return NextResponse.json({ 
      success: false, 
      error: error.message 
    }, { status: 500 });
  }
}