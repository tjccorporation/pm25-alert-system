import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma'; 

// 🇺🇸 ฟังก์ชันแปลงค่า PM2.5 ดิบ เป็นมาตรฐาน US-AQI
function calculateUsAqi(pm25: number): number {
  if (pm25 < 0) return 0;
  if (pm25 <= 12.0) return Math.round((50 / 12.0) * pm25);
  if (pm25 <= 35.4) return Math.round(((100 - 51) / (35.4 - 12.1)) * (pm25 - 12.1) + 51);
  if (pm25 <= 55.4) return Math.round(((150 - 101) / (55.4 - 35.5)) * (pm25 - 35.5) + 101);
  if (pm25 <= 150.4) return Math.round(((200 - 151) / (150.4 - 55.5)) * (pm25 - 55.5) + 151);
  if (pm25 <= 250.4) return Math.round(((300 - 201) / (250.4 - 150.5)) * (pm25 - 150.5) + 201);
  if (pm25 <= 350.4) return Math.round(((400 - 301) / (350.4 - 250.5)) * (pm25 - 250.5) + 301);
  if (pm25 <= 500.4) return Math.round(((500 - 401) / (500.4 - 350.5)) * (pm25 - 350.5) + 401);
  return Math.round(pm25);
}

const getAqiInfo = (aqi: number) => {
  if (aqi <= 50) return { status: "ดีมาก (สีเขียว)", text: '🟢 ดีมาก', advice: "กิจกรรมกลางแจ้งได้ปกติ" };
  if (aqi <= 100) return { status: "ปานกลาง (สีเหลือง)", text: '🟡 ปานกลาง', advice: "กลุ่มเสี่ยงควรสังเกตอาการ" };
  if (aqi <= 150) return { status: "เริ่มมีผลกระทบ (สีส้ม)", text: '🟠 เริ่มมีผลกระทบ', advice: "ควรสวมหน้ากากอนามัย" };
  if (aqi <= 200) return { status: "มีผลกระทบต่อสุขภาพ (สีแดง)", text: '🔴 มีผลกระทบต่อสุขภาพ', advice: "งดกิจกรรมกลางแจ้ง" };
  return { status: "อันตราย (สีม่วง)", text: '🟣 อันตราย', advice: "อันตรายต่อสุขภาพอย่างยิ่ง" };
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get('key');
  
  // 1. ตรวจสอบความปลอดภัย (ใส่ key ทุกครั้งที่ยิงจาก Cron-job.org)
  if (key !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const res = await fetch(`http://air4thai.pcd.go.th/services/getNewAQI_JSON.php`, { cache: 'no-store' });
    const result = await res.json();
    
    const ubonStation = result.stations.find((s: any) => s.areaTH.includes("อุบลราชธานี"));
    if (!ubonStation || !ubonStation.AQILast) throw new Error("Station not found");

    const rawPm25 = ubonStation.AQILast.PM25?.value !== "-" ? parseFloat(ubonStation.AQILast.PM25.value) : 0;
    const rawPm10 = ubonStation.AQILast.PM10?.value !== "-" ? parseFloat(ubonStation.AQILast.PM10.value) : 0;
    
    const usAqi = calculateUsAqi(rawPm25); 
    const dateStr = `${ubonStation.AQILast.date}T${ubonStation.AQILast.time}:00+07:00`;
    const recordedAt = new Date(dateStr);
    const stationId = "ubon_air4thai";

    // 2. บันทึกลงตารางเดียวคือ Pm25Log
    await prisma.pm25Log.upsert({
      where: { 
        stationId_recordedAt: { 
          stationId: stationId, 
          recordedAt: recordedAt 
        } 
      },
      update: { aqiValue: usAqi, pm25Value: rawPm25, pm10Value: rawPm10 },
      create: {
        stationId: stationId,
        stationName: "สถานีตรวจวัด OTOP อุบลราชธานี (Air4Thai)",
        pm25Value: rawPm25,
        pm10Value: rawPm10,
        aqiValue: usAqi,
        isSummary: false,
        recordedAt: recordedAt,
      },
    });

    // 3. ระบบแจ้งเตือน LINE Notify
    const lineToken = process.env.LINE_ACCESS_TOKEN;
    const isManualNotify = searchParams.get('notify') === 'true';
    let shouldNotify = isManualNotify;

    if (!isManualNotify && usAqi > 100) {
      const startOfDay = new Date(recordedAt);
      startOfDay.setHours(0, 0, 0, 0);

      const alreadyNotified = await prisma.pm25Log.findFirst({
        where: {
          stationId: stationId,
          isSummary: true,
          recordedAt: { gte: startOfDay }
        }
      });

      if (!alreadyNotified) {
        shouldNotify = true;
        await prisma.pm25Log.create({
          data: {
            stationId: stationId,
            stationName: "แจ้งเตือนอัตโนมัติ",
            pm25Value: rawPm25,
            aqiValue: usAqi,
            isSummary: true,
            recordedAt: recordedAt,
          }
        });
      }
    }

    if (lineToken && shouldNotify) {
      const info = getAqiInfo(usAqi);
      const message = `
อัปเดตคุณภาพอากาศ อุบลราชธานี 🌤️
------------------------------
📍 ค่า AQI: ${usAqi} (${info.text})
🚥 ระดับ: ${info.status}
🏥 คำแนะนำ: ${info.advice}

💨 ฝุ่น PM2.5: ${rawPm25} µg/m³
🪨 ฝุ่น PM10: ${rawPm10} µg/m³
------------------------------
🕒 ข้อมูลอัปเดตเวลา: ${ubonStation.AQILast.time} น.
      `;

      await fetch('https://notify-api.line.me/api/notify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Bearer ${lineToken}`
        },
        body: new URLSearchParams({ message: message })
      });
    }

    return NextResponse.json({ success: true, usAqi, rawPm25, rawPm10, time: recordedAt });

  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}