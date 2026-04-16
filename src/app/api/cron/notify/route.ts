import { NextResponse } from 'next/server';
// ถอยกลับไปที่โฟลเดอร์ lib เพื่อเรียกใช้งาน prisma client
import { prisma } from '../../../../lib/prisma';

export async function GET() {
  try {
    // 1. ตรวจสอบ Environment Variables
    const API_KEY = process.env.IQAIR_API_KEY;
    const LINE_TOKEN = process.env.LINE_ACCESS_TOKEN;
    
    if (!API_KEY || !LINE_TOKEN) {
      throw new Error("Missing API Keys in Environment Variables");
    }

    // 2. ดึงค่าฝุ่นล่าสุดจาก IQAir (พิกัด: ยโสธร)
    const res = await fetch(
      `https://api.airvisual.com/v2/city?city=Yasothon&state=Yasothon&country=Thailand&key=${API_KEY}`,
      { cache: 'no-store' } // บังคับไม่ให้แคชข้อมูลเพื่อให้ได้ค่าใหม่ล่าสุดจริง ๆ
    );
    const result = await res.json();

    if (result.status !== "success") {
      console.error("IQAir API Error:", result);
      throw new Error("Failed to fetch data from IQAir");
    }

    const aqi = result.data.current.pollution.aqius;
    const pm25Value = result.data.current.pollution.pr || 0; // บางพื้นที่ API อาจไม่ส่งค่าดิบ pr มา
    const stationName = "ยโสธร";

    // 3. Logic ประมวลผลระดับสีและคำแนะนำ (AQI Standard)
    let aqiColor = "";
    let aqiStatus = "";
    let recommendation = "";

    if (aqi <= 25) {
      aqiColor = "🔵 สีฟ้า";
      aqiStatus = "คุณภาพอากาศดีมาก";
      recommendation = "ประชาชนทุกคนสามารถทำกิจกรรมกลางแจ้งได้ตามปกติ";
    } else if (aqi <= 50) {
      aqiColor = "🟢 สีเขียว";
      aqiStatus = "คุณภาพอากาศดี";
      recommendation = "ประชาชนทั่วไปสามารถทำกิจกรรมกลางแจ้งได้ตามปกติ";
    } else if (aqi <= 100) {
      aqiColor = "🟡 สีเหลือง";
      aqiStatus = "คุณภาพอากาศปานกลาง";
      recommendation = "กลุ่มเสี่ยงควรลดระยะเวลาการทำกิจกรรมกลางแจ้ง";
    } else if (aqi <= 200) {
      aqiColor = "🟠 สีส้ม";
      aqiStatus = "เริ่มมีผลกระทบต่อสุขภาพ";
      recommendation = "ควรลดกิจกรรมกลางแจ้ง หรือสวมหน้ากากอนามัยเมื่อจำเป็น";
    } else {
      aqiColor = "🔴 สีแดง";
      aqiStatus = "มีผลกระทบต่อสุขภาพอย่างมาก";
      recommendation = "ควรงดกิจกรรมกลางแจ้งทุกชนิด และสวมหน้ากาก N95";
    }

    // 4. บันทึกสถิติลง Supabase (บันทึกเฉพาะเมื่อค่า AQI เปลี่ยนแปลง)
    try {
      // ในส่วนของข้อ 4
      const latestLog = await prisma.pm25Log.findFirst({
        // ลบ where ออกชั่วคราวถ้ายังไม่ได้ generate client ใหม่
        orderBy: { recordedAt: 'desc' },
      }) as any; // ใช้ as any เพื่อบอก TypeScript ว่าไม่ต้องตรวจ Type ตรงนี้แรงเกินไป

      // ถ้าไม่มีข้อมูลเดิม หรือ ค่า AQI ใหม่ไม่เท่ากับค่าล่าสุด -> บันทึกแถวใหม่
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
        console.log(`[Database] บันทึกค่าใหม่: ${aqi} (มีการเปลี่ยนแปลง)`);
      } else {
        console.log(`[Database] ค่า AQI ยังเป็น ${aqi} เท่าเดิม -> ข้ามการบันทึก`);
      }
    } catch (dbError) {
      console.error("[Database Error]:", dbError);
    }

    // 5. ดึงรายชื่อ User ที่ Active และส่ง LINE Notification
    const users = await prisma.lineUser.findMany({
      where: { isActive: true }
    });
    const userIds = users.map((u) => u.lineUserId);

    if (userIds.length > 0) {
      const now = new Date();
      const dateStr = now.toLocaleDateString('th-TH', { 
        year: 'numeric', month: 'long', day: 'numeric' 
      });
      const timeStr = now.toLocaleTimeString('th-TH', { 
        hour: '2-digit', minute: '2-digit' 
      });

      const messageText = `📢 รายงานคุณภาพอากาศ (AQI)
📌 พื้นที่: จังหวัด${stationName}
⏰ ข้อมูลวันที่: ${dateStr} | ${timeStr} น.

📊 ดัชนีคุณภาพอากาศ: ${aqi}
🚥 ระดับ: ${aqiColor} (${aqiStatus})

🏥 ข้อแนะนำ:
${recommendation}

📉 ดูสถิติย้อนหลังและกราฟละเอียดได้ที่:
[ระบุลิงก์เว็บไซต์ของคุณ]`;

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

      if (!lineRes.ok) {
        console.error("LINE API Error:", await lineRes.json());
      }
    }

    return NextResponse.json({
      success: true,
      data: { aqi, status: aqiStatus, notifiedUsers: userIds.length }
    });

  } catch (error: any) {
    console.error("Cron Job Error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}