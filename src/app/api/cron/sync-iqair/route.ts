import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

// ─────────────────────────────────────────────────────────────────────────
// ฟังก์ชันคำนวณ US AQI จากค่า PM2.5
// ─────────────────────────────────────────────────────────────────────────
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

// ─────────────────────────────────────────────────────────────────────────
// ฟังก์ชันจัดกลุ่มสีและคำแนะนำ
// ─────────────────────────────────────────────────────────────────────────
function getAqiInfo(aqi: number) {
  if (aqi <= 50) return { color: "🟢", status: "ดี", advice: "กิจกรรมกลางแจ้งได้ปกติ" };
  if (aqi <= 100) return { color: "🟡", status: "ปานกลาง", advice: "กลุ่มเสี่ยงควรระวัง" };
  if (aqi <= 150) return { color: "🟠", status: "เริ่มมีผลกระทบ", advice: "ควรสวมหน้ากากอนามัย" };
  return { color: "🔴", status: "มีผลกระทบมาก", advice: "งดกิจกรรมกลางแจ้ง" };
}

// ─────────────────────────────────────────────────────────────────────────
// MAIN API HANDLER (รันทุก 15-30 นาทีจาก External Cron)
// ─────────────────────────────────────────────────────────────────────────
export async function GET(request: Request) {
  // 1. ตรวจสอบความปลอดภัย (Security Gate)
  const { searchParams } = new URL(request.url);
  const key = searchParams.get('key');
  
  if (key !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // 2. ตั้งค่าตัวแปรเริ่มต้น
    const isManualNotify = searchParams.get('notify') === 'true';
    const LINE_TOKEN = process.env.LINE_ACCESS_TOKEN;

    // 3. ดึงข้อมูลจาก Air4Thai
    const res = await fetch(
      `http://air4thai.pcd.go.th/services/getNewAQI_JSON.php`,
      { cache: 'no-store' }
    );
    const result = await res.json();
    
    // ค้นหาสถานีอุบลราชธานี
    const ubonStation = result.stations.find((s: any) => s.areaTH.includes("อุบลราชธานี"));
    if (!ubonStation || !ubonStation.AQILast) throw new Error("Station not found");

    const rawPm25 = parseFloat(ubonStation.AQILast.PM25.value);
    const aqi = calculateUsAqi(rawPm25);
    const stationName = "อุบลราชธานี";
    
    // แปลงเวลาจาก API เป็น Date Object (ไทย UTC+7)
    const dateStr = `${ubonStation.AQILast.date}T${ubonStation.AQILast.time}:00+07:00`;
    const recordedAt = new Date(dateStr);

    // 4. บันทึกลง Database (ใช้ upsert เพื่อป้องกันข้อมูลซ้ำซ้อนใน Supabase)
    const log = await prisma.pm25Log.upsert({
      where: {
        stationId_recordedAt: {
          stationId: "ubon_01",
          recordedAt: recordedAt,
        },
      },
      update: {
        aqiValue: aqi,
        pm25Value: rawPm25,
      },
      create: {
        stationId: "ubon_01",
        stationName: stationName,
        pm25Value: rawPm25,
        aqiValue: aqi,
        isSummary: false,
        recordedAt: recordedAt,
      },
    });

    // 5. ลอจิกการแจ้งเตือน LINE
    let shouldNotify = false;
    if (isManualNotify) {
      shouldNotify = true;
    } else if (aqi > 100) { 
      const startOfDay = new Date(recordedAt); 
      startOfDay.setHours(0, 0, 0, 0);

      const alreadyNotified = await prisma.pm25Log.findFirst({
        where: {
          isSummary: true,
          recordedAt: { gte: startOfDay }
        }
      });

      if (!alreadyNotified) {
        shouldNotify = true;
        await prisma.pm25Log.create({
          data: {
            stationId: "ubon_01",
            stationName: stationName,
            pm25Value: rawPm25,
            aqiValue: aqi,
            isSummary: true, 
            recordedAt: recordedAt,
          },
        });
      }
    }

    // 6. ส่ง Multicast หา User (ถ้าเข้าเงื่อนไขแจ้งเตือน)
    if (shouldNotify && LINE_TOKEN) {
      const users = await prisma.lineUser.findMany({ where: { isActive: true } });
      const userIds = users.map((u: any) => u.lineUserId);

      if (userIds.length > 0) {
        const info = getAqiInfo(aqi);
        const timeStr = recordedAt.toLocaleTimeString('th-TH', { 
          hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' 
        });

        const messageText = `⚠️ แจ้งเตือนฝุ่นอุบลฯ\n⏰ เวลา: ${timeStr} น.\n📊 AQI: ${aqi}\n🚥 ระดับ: ${info.color} ${info.status}\n🏥 ${info.advice}\n\n*แจ้งเตือนอัตโนมัติวันละ 1 ครั้งเมื่อค่าฝุ่นสูง`;

        await fetch('https://api.line.me/v2/bot/message/multicast', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${LINE_TOKEN}`,
          },
          body: JSON.stringify({
            to: userIds,
            messages: [{ type: 'text', text: messageText }],
          }),
        });
      }
    }

    return NextResponse.json({ 
      success: true, 
      aqi, 
      time: recordedAt.toISOString(),
      notified: shouldNotify 
    });

  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}