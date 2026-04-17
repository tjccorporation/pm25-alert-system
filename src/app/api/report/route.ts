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

    // 🟢 1. บันทึกข้อมูลคนแจ้งจาก LINE (Upsert: มีแล้วอัปเดต / ยังไม่มีให้สร้างใหม่)
    // การทำแบบนี้จะทำให้ระบบจำได้ว่าใครเป็นคนส่ง และติดตามสถานะได้
    if (userId) {
      await prisma.lineUser.upsert({
        where: { lineUserId: userId },
        update: { displayName: reporterName }, // อัปเดตชื่อเผื่อเขาเปลี่ยนชื่อในไลน์
        create: { 
          lineUserId: userId, 
          displayName: reporterName 
        },
      });
    }

    // ✨ 2. ใช้ ExecuteRaw เพื่อบันทึกลงฟิลด์ Geography (PostGIS)
    await prisma.$executeRaw`
      INSERT INTO "disaster_reports" (
        "id", "userId", "reporterName", "reporterPhone", 
        "type", "description", "locationDetails", 
        "latitude", "longitude", "location", 
        "imageUrl", "status", "createdAt", "updatedAt"
      )
      VALUES (
        gen_random_uuid(), 
        ${userId || null}, 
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
    console.error("❌ SQL Insert Error:", error.message);
    return NextResponse.json({ 
      success: false, 
      error: error.message 
    }, { status: 500 });
  }
}