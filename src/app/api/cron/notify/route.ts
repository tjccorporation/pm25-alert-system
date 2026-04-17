import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

export async function GET(request: Request) {
  try {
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
    if (result.status !== "success") throw new Error("Failed to fetch IQAir");

    const aqi = result.data.current.pollution.aqius;
    const pm25Value = result.data.current.pollution.pr || 0;
    const stationName = "ยโสธร";
    
    const now = new Date();
    const thaiTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Bangkok" }));

    // 2. ประมวลผลระดับสี (ตามเกณฑ์ AQI)
    const getAqiInfo = (val: number) => {
      if (val <= 50) return { color: "🟢 สีเขียว", status: "ดี", advice: "ทำกิจกรรมกลางแจ้งได้ปกติ" };
      if (val <= 100) return { color: "🟡 สีเหลือง", status: "ปานกลาง", advice: "กลุ่มเสี่ยงควรระวัง" };
      if (val <= 200) return { color: "🟠 สีส้ม", status: "เริ่มมีผลกระทบ", advice: "ควรสวมหน้ากากอนามัย" };
      return { color: "🔴 สีแดง", status: "มีผลกระทบมาก", advice: "งดกิจกรรมกลางแจ้ง" };
    };
    const info = getAqiInfo(aqi);

    // 3. บันทึกข้อมูลลง Database (ทำทุกชั่วโมงเพื่อเอากราฟ)
    // เราจะบันทึก Log ปกติ (isSummary: false) ทุกชั่วโมง
    await prisma.pm25Log.create({
      data: {
        stationId: "YASO_01",
        stationName: stationName,
        pm25Value: pm25Value,
        aqiValue: aqi,
        isSummary: false,
        recordedAt: thaiTime, // ✅ เปลี่ยนจาก new Date() เป็น thaiTime
      },
    });

    // 4. Logic การแจ้งเตือน
    let shouldNotify = false;

    if (isManualNotify) {
      shouldNotify = true;
    } else if (aqi > 95) {
      // 📌 2. ปรับการหาจุดเริ่มต้นของวันให้เป็น 00:00 น. ของไทย
      const startOfDay = new Date(thaiTime); 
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
            stationId: "YASO_01",
            stationName: stationName,
            pm25Value: pm25Value,
            aqiValue: aqi,
            isSummary: true, 
            recordedAt: thaiTime, // ✅ เปลี่ยนเป็น thaiTime
          },
        });
      }
    }

    // 5. ส่ง LINE Notification
    let notifiedCount = 0;
    if (shouldNotify) {
      const users = await prisma.lineUser.findMany({ where: { isActive: true } });
      const userIds = users.map((u: any) => u.lineUserId);

      if (userIds.length > 0) {
        // 📌 3. ปรับการแสดงเวลาในข้อความ LINE ให้เป็นเวลาไทย
        const timeStr = thaiTime.toLocaleTimeString('th-TH', { 
            hour: '2-digit', 
            minute: '2-digit',
            timeZone: 'Asia/Bangkok' 
        });
        
        const messageText = `⚠️ แจ้งเตือนฝุ่นเกินมาตรฐาน!\n📌 พื้นที่: ${stationName}\n⏰ เวลา: ${timeStr} น.\n\n📊 AQI: ${aqi}\n🚥 ระดับ: ${info.color}\n🏥 คำแนะนำ: ${info.advice}\n\n*ระบบจะแจ้งเตือนอัตโนมัติเพียงวันละ 1 ครั้งเมื่อค่าฝุ่นเกิน 95 เท่านั้น`;
        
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
        notifiedCount = userIds.length;
      }
    }

    return NextResponse.json({ success: true, aqi, notified: shouldNotify });

  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}