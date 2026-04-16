import { NextResponse } from 'next/server';
// แก้ Path ให้ถูกต้อง ถอย 4 ชั้น: notify -> cron -> api -> app -> แล้วเข้า lib
import { prisma } from '../../../../lib/prisma';

export async function GET() {
  try {
    // 1. ตรวจสอบ API Key
    const API_KEY = process.env.IQAIR_API_KEY;
    if (!API_KEY) throw new Error("Missing IQAIR_API_KEY in .env");

    // 2. ดึงค่าฝุ่นล่าสุด (พิกัด: ยโสธร)
    const res = await fetch(`https://api.airvisual.com/v2/city?city=Yasothon&state=Yasothon&country=Thailand&key=${API_KEY}`);
    const result = await res.json();
    
    if (result.status !== "success") {
      console.error("IQAir Error:", result);
      throw new Error("API IQAir Request Failed");
    }
    
    const aqi = result.data.current.pollution.aqius;

    // 3. Logic ประมวลผลระดับสีและคำแนะนำตามมาตรฐาน AQI (ฉบับทางการ)
    let aqiColor = "";
    let aqiStatus = "";
    let recommendation = "";

    if (aqi <= 25) {
      aqiColor = "🔵 สีฟ้า";
      aqiStatus = "คุณภาพอากาศดีมาก";
      recommendation = "ประชาชนทุกคนสามารถทำกิจกรรมกลางแจ้งและการท่องเที่ยวได้ตามปกติ";
    } else if (aqi <= 50) {
      aqiColor = "🟢 สีเขียว";
      aqiStatus = "คุณภาพอากาศดี";
      recommendation = "ประชาชนทั่วไปสามารถทำกิจกรรมกลางแจ้งได้ตามปกติ";
    } else if (aqi <= 100) {
      aqiColor = "🟡 สีเหลือง";
      aqiStatus = "ปานกลาง";
      recommendation = "ประชาชนทั่วไปทำกิจกรรมได้ปกติ / กลุ่มเสี่ยงควรลดระยะเวลาทำกิจกรรมกลางแจ้ง";
    } else if (aqi <= 200) {
      aqiColor = "🟠 สีส้ม";
      aqiStatus = "เริ่มมีผลกระทบต่อสุขภาพ";
      recommendation = "ควรลดระยะเวลาการทำกิจกรรมกลางแจ้ง หรือใช้อุปกรณ์ป้องกันตนเอง (สวมหน้ากากอนามัย) หากมีความจำเป็น";
    } else {
      aqiColor = "🔴 สีแดง";
      aqiStatus = "มีผลกระทบต่อสุขภาพอย่างมาก";
      recommendation = "ควรงดกิจกรรมกลางแจ้งทุกชนิด หลีกเลี่ยงพื้นที่ที่มีมลพิษสูง และสวมหน้ากาก N95 ตลอดเวลาเมื่ออยู่นอกอาคาร";
    }

    // 4. บันทึกสถิติลงตาราง Pm25Log ใน Database
    try {
      await prisma.pm25Log.create({
        data: {
          stationId: "YASO-01", 
          stationName: "ยโสธร",
          pm25Value: result.data.current.pollution.pr || aqi,
          aqiValue: aqi
        }
      });
      console.log("✅ บันทึกสถิติลง Database สำเร็จ");
    } catch (logError) {
      console.error("❌ บันทึกสถิติผิดพลาด:", logError);
    }

    // 5. ดึงรายชื่อ User ทั้งหมดจาก Database ที่ยัง Active
    const users = await prisma.lineUser.findMany({
      where: { isActive: true }
    });

    const userIds = users.map((u) => u.lineUserId);

    // 6. ส่งข้อความแบบ Multicast เข้า LINE
    if (userIds.length > 0) {
      const lineToken = process.env.LINE_ACCESS_TOKEN;
      if (!lineToken) throw new Error("Missing LINE_ACCESS_TOKEN in .env");

      // สร้างวันที่และเวลาปัจจุบันแบบภาษาไทย
      const now = new Date();
      const dateStr = now.toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
      const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

      // ประกอบร่างข้อความใหม่สไตล์ประกาศราชการ
      const messageText = `ประกาศสถานการณ์คุณภาพอากาศ (AQI)
ประจำวันที่ ${dateStr} เวลา ${timeStr} น.
📍 พื้นที่: จังหวัดยโสธร

📊 ดัชนีคุณภาพอากาศ: ${aqi}
🚥 ระดับมลพิษ: ${aqiColor}
⚠️ เกณฑ์: ${aqiStatus}

🏥 ข้อแนะนำการปฏิบัติตน:
${recommendation}

🔗 ตรวจสอบสถิติและข้อมูลเชิงลึกได้ที่ศูนย์เฝ้าระวังฯ:
[ใส่ลิงก์เว็บไซต์ของคุณที่นี่]`; // <- อย่าลืมแก้ตรงนี้เป็นโดเมนจริงตอนนำขึ้น Server นะครับ

      const lineRes = await fetch('https://api.line.me/v2/bot/message/multicast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${lineToken}`,
        },
        body: JSON.stringify({
          to: userIds,
          messages: [{
            type: 'text',
            text: messageText
          }],
        }),
      });

      if (!lineRes.ok) {
        const errorData = await lineRes.json();
        console.error("LINE Messaging API Error:", errorData);
        throw new Error("Failed to send message via LINE");
      }
    }

    return NextResponse.json({ success: true, count: userIds.length, aqi: aqi });
    
  } catch (error: any) {
    console.error("Cron Notify Error:", error.message || error);
    return NextResponse.json({ error: "Failed to process notification", details: error.message }, { status: 500 });
  }
}