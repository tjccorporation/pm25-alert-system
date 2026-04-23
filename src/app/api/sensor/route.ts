import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/prisma';
export async function POST(req: Request) {
  try {
    // รับค่าที่เครื่องวัดฝุ่นส่งมา
    const body = await req.json();
    const pm25 = parseFloat(body.pm25);
    const pm10 = body.pm10 ? String(body.pm10) : "-";

    // 🧮 แปลง PM2.5 เป็น US AQI (ใช้สูตรเดิมที่คุณมี)
    let realUsAqi = 0;
    if (pm25 > 0) {
      let cL = 0, cH = 12, iL = 0, iH = 50;
      if (pm25 > 12.0 && pm25 <= 35.4) { cL = 12.1; cH = 35.4; iL = 51; iH = 100; }
      else if (pm25 > 35.4 && pm25 <= 55.4) { cL = 35.5; cH = 55.4; iL = 101; iH = 150; }
      else if (pm25 > 55.4 && pm25 <= 150.4) { cL = 55.5; cH = 150.4; iL = 151; iH = 200; }
      else if (pm25 > 150.4 && pm25 <= 250.4) { cL = 150.5; cH = 250.4; iL = 201; iH = 300; }
      else if (pm25 > 250.4 && pm25 <= 350.4) { cL = 250.5; cH = 350.4; iL = 301; iH = 400; }
      else if (pm25 > 350.4) { cL = 350.5; cH = 500.4; iL = 401; iH = 500; }
      realUsAqi = Math.round(((iH - iL) / (cH - cL)) * (pm25 - cL) + iL);
    }

    const updateTime = new Date(); // เวลาปัจจุบันที่เครื่องส่งมา

    // อัปเดตลง Database ทันที
    await prisma.aqiCache.upsert({
      where: { id: 1 },
      update: { aqi: realUsAqi, updatedAt: updateTime },
      create: { id: 1, aqi: realUsAqi, updatedAt: updateTime }
    });

    return NextResponse.json({ success: true, message: "บันทึกข้อมูลจากเครื่องสำเร็จ" }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "ข้อมูลที่ส่งมาไม่ถูกต้อง" }, { status: 400 });
  }
}