import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const isManualNotify = searchParams.get('notify') === 'true';
    const key = searchParams.get('key');

    // 🔒 1. Check Security Key
    if (key !== process.env.CRON_SECRET) {
       return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const LINE_TOKEN = process.env.LINE_ACCESS_TOKEN;
    if (!LINE_TOKEN) throw new Error("Missing LINE_ACCESS_TOKEN");

    // 🌐 2. Fetch Data from Air4Thai
    const res = await fetch(`http://air4thai.pcd.go.th/services/getNewAQI_JSON.php`, { cache: 'no-store' });
    const result = await res.json();
    
    const ubonStation = result.stations.find((s: any) => s.areaTH.includes("อุบลราชธานี"));
    if (!ubonStation || !ubonStation.AQILast) throw new Error("Failed to fetch Air4Thai Ubon");

    const rawPm25 = ubonStation.AQILast.PM25?.value !== "-" ? parseFloat(ubonStation.AQILast.PM25.value) : 0;
    const rawPm10 = ubonStation.AQILast.PM10?.value !== "-" ? parseFloat(ubonStation.AQILast.PM10.value) : 0;
    
    const aqi = calculateUsAqi(rawPm25); 
    const stationId = "ubon_air4thai";
    const stationName = "สถานีอุบลราชธานี (Air4Thai)";
    
    const dateStr = `${ubonStation.AQILast.date}T${ubonStation.AQILast.time}:00+07:00`;
    const recordedAt = new Date(dateStr);

    // 💾 3. บันทึกข้อมูล (UPSERT ป้องกันข้อมูลซ้ำ)
    // ✅ แก้ส่วนที่ 2 ในไฟล์ของคุณ
await prisma.pm25Log.upsert({
  where: { 
    stationId_recordedAt: { 
      stationId: stationId, 
      recordedAt: recordedAt 
    } 
  },
  update: { 
    aqiValue: aqi, 
    pm25Value: rawPm25, 
    pm10Value: rawPm10 
  },
  create: {
    stationId: stationId,
    stationName: stationName,
    pm25Value: rawPm25,
    pm10Value: rawPm10,
    aqiValue: aqi,
    isSummary: false,
    recordedAt: recordedAt,
  },
});

    // ⚡ 4. อัปเดต Cache (เพื่อให้หน้าเว็บเปลี่ยนเลขทันที)
    try {
      await (prisma as any).aqi_cache.upsert({
        where: { id: 1 },
        update: { aqi: aqi, pm25: rawPm25, pm10: rawPm10, updatedAt: new Date() },
        create: { id: 1, aqi: aqi, pm25: rawPm25, pm10: rawPm10 }
      });
    } catch (e) { console.log("Cache update skipped"); }

    // 📢 5. Logic การแจ้งเตือน
    let shouldNotify = isManualNotify;
    if (!isManualNotify && aqi > 100) { 
      const startOfDay = new Date(recordedAt); 
      startOfDay.setHours(0, 0, 0, 0);

      const alreadyNotified = await prisma.pm25Log.findFirst({
        where: {
          stationId: stationId,
          isSummary: true,
          recordedAt: { gte: startOfDay }
        }
      });

      // ✅ แก้จาก .create เป็น .update เพราะเรามีข้อมูลจากการ upsert ข้างบนอยู่แล้ว
      if (!alreadyNotified) {
          shouldNotify = true;
          await prisma.pm25Log.update({
              where: {
                  stationId_recordedAt: {
                      stationId: stationId,
                      recordedAt: recordedAt,
                  },
              },
              data: {
                  isSummary: true, // แค่ทำเครื่องหมายว่าแจ้งเตือนแล้วในข้อมูลก้อนเดิม
              },
          });
      }
    }

    // 🤖 6. ส่ง LINE (Broadcast Message)
    if (shouldNotify) {
      const info = getAqiInfo(aqi);
      const timeStr = recordedAt.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
      const messageText = `อัปเดตฝุ่นอุบลฯ 🌤️\n⏰ เวลา: ${timeStr} น.\n📊 AQI: ${aqi}\n🚥 ระดับ: ${info.status}\n🏥 ${info.advice}`;

      // เปลี่ยนจาก Notify เป็น Messaging API Broadcast
      await fetch('https://api.line.me/v2/bot/message/broadcast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${LINE_TOKEN}`
        },
        body: JSON.stringify({
          messages: [{ type: "text", text: messageText }]
        })
      });
    }

    return NextResponse.json({ success: true, aqi, time: recordedAt });

  } catch (error: any) {
    console.error("🚨 Cron Error:", error.message);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// --- Functions ช่วยเหลือ (ปรับปรุงใหม่) ---
function calculateUsAqi(pm25: number): number {
  if (pm25 < 0) return 0;
  if (pm25 <= 12.0) return Math.round((50 / 12.0) * pm25);
  if (pm25 <= 35.4) return Math.round(((100 - 51) / (35.4 - 12.1)) * (pm25 - 12.1) + 51);
  if (pm25 <= 55.4) return Math.round(((150 - 101) / (55.4 - 35.5)) * (pm25 - 35.5) + 101);
  if (pm25 <= 150.4) return Math.round(((200 - 151) / (150.4 - 55.5)) * (pm25 - 55.5) + 151);
  if (pm25 <= 250.4) return Math.round(((300 - 201) / (250.4 - 150.5)) * (pm25 - 150.5) + 201);
  return Math.round(pm25); 
}

function getAqiInfo(aqi: number) {
  if (aqi <= 50) return { status: "ดีมาก (สีเขียว)", advice: "กิจกรรมกลางแจ้งได้ปกติ" };
  if (aqi <= 100) return { status: "ปานกลาง (สีเหลือง)", advice: "กลุ่มเสี่ยงควรสังเกตอาการ" };
  if (aqi <= 150) return { status: "เริ่มมีผลกระทบ (สีส้ม)", advice: "ควรสวมหน้ากากอนามัย" };
  if (aqi <= 200) return { status: "มีผลกระทบมาก (สีแดง)", advice: "งดกิจกรรมกลางแจ้ง" };
  return { status: "อันตราย (สีม่วง)", advice: "เลี่ยงการออกนอกอาคาร" };
}