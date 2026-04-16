import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

const LINE_ACCESS_TOKEN = process.env.LINE_ACCESS_TOKEN;
const IQAIR_API_KEY = process.env.IQAIR_API_KEY;

// --- ฟังก์ชันดึงค่าฝุ่นจาก IQAir (ยโสธร) ---
async function getPM25Data() {
  const url = `https://api.airvisual.com/v2/city?city=Yasothon&state=Yasothon&country=Thailand&key=${IQAIR_API_KEY}`;

  try {
    const res = await fetch(url);
    const result = await res.json();
    if (result.status === "success") {
      return result.data.current.pollution.aqius;
    }
    console.error("IQAir Error:", result);
    return null;
  } catch (e) {
    console.error("IQAir Fetch Error:", e);
    return null;
  }
}

export async function POST(req: Request) {
  try {
    if (!LINE_ACCESS_TOKEN) {
      return NextResponse.json({ error: "Config error" }, { status: 500 });
    }

    const body = await req.json();
    const events = body.events;

    if (events && events.length > 0) {
      for (const event of events) {
        const lineUserId = event.source.userId;
        const replyToken = event.replyToken;

        if (!lineUserId) continue;

        // 1. จัดการเมื่อมีคน Follow
        if (event.type === 'follow') {
          await prisma.lineUser.upsert({
            where: { lineUserId: lineUserId },
            update: { isActive: true },
            create: { lineUserId: lineUserId },
          });
          const welcomeMsg = "ศูนย์เฝ้าระวังคุณภาพอากาศและมลพิษ จังหวัดยโสธร ยินดีให้บริการครับ\n\nท่านสามารถกดปุ่มที่เมนูด้านล่างเพื่อตรวจสอบสถานการณ์ฝุ่น PM2.5 ได้ทันทีครับ";
          await sendLineReply(replyToken, welcomeMsg);
        }

        // 2. จัดการเมื่อมีการกดปุ่ม "ตรวจสอบคุณภาพอากาศ" หรือพิมพ์ "เช็คฝุ่น"
        if (event.type === 'message' && event.message.type === 'text') {
          const userMessage = event.message.text.trim();

          if (userMessage === 'ตรวจสอบคุณภาพอากาศ' || userMessage === 'เช็คฝุ่น') {
            const aqi = await getPM25Data();
            
            if (!aqi) {
              await sendLineReply(replyToken, "ขออภัยครับ ระบบไม่สามารถดึงข้อมูลจากสถานีตรวจวัดได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง");
              continue;
            }

            // แบ่งเกณฑ์มาตรฐานทางการ
            let aqiStatus = "";
            let aqiColor = "";
            let recommendation = "";

            if (aqi <= 25) {
              aqiStatus = "คุณภาพอากาศดีมาก"; aqiColor = "🔵";
              recommendation = "ประชาชนทุกคนสามารถทำกิจกรรมกลางแจ้งได้ตามปกติ";
            } else if (aqi <= 50) {
              aqiStatus = "คุณภาพอากาศดี"; aqiColor = "🟢";
              recommendation = "ประชาชนทั่วไปสามารถทำกิจกรรมกลางแจ้งได้ตามปกติ";
            } else if (aqi <= 100) {
              aqiStatus = "ปานกลาง"; aqiColor = "🟡";
              recommendation = "กลุ่มเสี่ยงควรลดระยะเวลาการทำกิจกรรมกลางแจ้ง";
            } else if (aqi <= 200) {
              aqiStatus = "เริ่มมีผลกระทบต่อสุขภาพ"; aqiColor = "🟠";
              recommendation = "ควรสวมหน้ากากอนามัยเมื่อออกนอกอาคาร และลดกิจกรรมกลางแจ้ง";
            } else {
              aqiStatus = "มีผลกระทบต่อสุขภาพอย่างมาก"; aqiColor = "🔴";
              recommendation = "ควรงดกิจกรรมกลางแจ้งทุกชนิด และสวมหน้ากาก N95";
            }

            const now = new Date();
            const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

            // แก้ไขข้อความตอบกลับโดยเอาลิงก์ภายนอกออก
            const msg = `รายงานคุณภาพอากาศล่าสุด (${timeStr} น.)
📍 พื้นที่: จังหวัดยโสธร

📊 ดัชนีคุณภาพอากาศ (AQI): ${aqi}
🚥 สถานะ: ${aqiStatus} ${aqiColor}

🏥 ข้อแนะนำ:
${recommendation}

🔗 ตรวจสอบสถิติย้อนหลังได้ที่หน้า Dashboard ระบบครับ`;

            await sendLineReply(replyToken, msg);
          }
        }
      }
    }

    return NextResponse.json({ message: 'OK' }, { status: 200 });
  } catch (error) {
    console.error('❌ Webhook Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

async function sendLineReply(replyToken: string, text: string) {
  await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${LINE_ACCESS_TOKEN}`,
    },
    body: JSON.stringify({
      replyToken: replyToken,
      messages: [{ type: 'text', text: text }],
    }),
  });
}