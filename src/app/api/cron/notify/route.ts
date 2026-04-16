import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

export async function GET(request: Request) {
  try {
    // ✨ [เพิ่มใหม่] เช็คว่า URL มีพารามิเตอร์ ?notify=true ต่อท้ายหรือไม่
    const { searchParams } = new URL(request.url);
    const isManualNotify = searchParams.get('notify') === 'true';

    const API_KEY = process.env.IQAIR_API_KEY;
    const LINE_TOKEN = process.env.LINE_ACCESS_TOKEN;

    if (!API_KEY || !LINE_TOKEN) {
      throw new Error("Missing Environment Variables");
    }

    // 1. ดึงข้อมูลจาก IQAir
    const res = await fetch(
      `https://api.airvisual.com/v2/city?city=Yasothon&state=Yasothon&country=Thailand&key=${API_KEY}`,
      { cache: 'no-store' }
    );
    const result = await res.json();

    if (result.status !== "success") {
      throw new Error("Failed to fetch data from IQAir");
    }

    const aqi = result.data.current.pollution.aqius;
    const pm25Value = result.data.current.pollution.pr || 0;
    const stationName = "ยโสธร";

    // 2. ประมวลผลระดับสีและคำแนะนำ
    let aqiColor = "";
    let aqiStatus = "";
    let recommendation = "";

    if (aqi <= 25) {
      aqiColor = "🔵 สีฟ้า"; aqiStatus = "คุณภาพอากาศดีมาก"; recommendation = "ทำกิจกรรมกลางแจ้งได้ตามปกติ";
    } else if (aqi <= 50) {
      aqiColor = "🟢 สีเขียว"; aqiStatus = "คุณภาพอากาศดี"; recommendation = "ทำกิจกรรมกลางแจ้งได้ตามปกติ";
    } else if (aqi <= 100) {
      aqiColor = "🟡 สีเหลือง"; aqiStatus = "ปานกลาง"; recommendation = "กลุ่มเสี่ยงควรลดกิจกรรมกลางแจ้ง";
    } else if (aqi <= 200) {
      aqiColor = "🟠 สีส้ม"; aqiStatus = "เริ่มมีผลกระทบ"; recommendation = "ลดกิจกรรมกลางแจ้ง หรือสวมหน้ากากอนามัย";
    } else {
      aqiColor = "🔴 สีแดง"; aqiStatus = "มีผลกระทบอย่างมาก"; recommendation = "งดกิจกรรมกลางแจ้ง และสวมหน้ากาก N95";
    }

    // 3. บันทึกสถิติลง Database (บันทึกเพื่อเอากราฟเฉยๆ)
    const latestLog = await prisma.pm25Log.findFirst({
      orderBy: { recordedAt: 'desc' },
    }) as any;

    if (!latestLog || latestLog.aqiValue !== aqi) {
      await prisma.pm25Log.create({
        data: {
          stationId: "YASO-01",
          stationName: stationName,
          pm25Value: pm25Value,
          aqiValue: aqi,
          isSummary: false,
          recordedAt: new Date(),
        },
      });
      console.log(`[Database] บันทึกค่าใหม่: ${aqi} (เพื่อแสดงในกราฟ)`);
    }

    let notifiedUsersCount = 0;

    // 4. ส่ง LINE เฉพาะตอนที่กดปุ่ม Manual จากหน้าเว็บเท่านั้น
    if (isManualNotify) {
      const users = await prisma.lineUser.findMany({ where: { isActive: true } });
      const userIds = users.map((u: any) => u.lineUserId);

      if (userIds.length > 0) {
        const now = new Date();
        const dateStr = now.toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
        const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

        const messageText = `📢 แจ้งเตือนคุณภาพอากาศ (AQI)
📌 พื้นที่: จังหวัด${stationName}
⏰ เวลา: ${dateStr} | ${timeStr} น.

📊 ดัชนีคุณภาพอากาศ: ${aqi}
🚥 ระดับ: ${aqiColor} (${aqiStatus})

🏥 ข้อแนะนำ:
${recommendation}`;

        const lineRes = await fetch('https://api.line.me/v2/bot/message/multicast', {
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

        if (lineRes.ok) {
          notifiedUsersCount = userIds.length;
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: { aqi, status: aqiStatus, notifiedUsers: notifiedUsersCount }
    });

  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}