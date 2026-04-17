import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

const LINE_ACCESS_TOKEN = process.env.LINE_ACCESS_TOKEN;
const IQAIR_API_KEY = process.env.IQAIR_API_KEY;

// --- ฟังก์ชันดึงค่าฝุ่นจาก IQAir ---
async function getPM25Data() {
  const url = `https://api.airvisual.com/v2/city?city=Yasothon&state=Yasothon&country=Thailand&key=${IQAIR_API_KEY}`;
  try {
    const res = await fetch(url);
    const result = await res.json();
    return result.status === "success" ? result.data.current.pollution.aqius : null;
  } catch (e) { return null; }
}

export async function POST(req: Request) {
  try {
    if (!LINE_ACCESS_TOKEN) return NextResponse.json({ error: "Config error" }, { status: 500 });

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
          await sendLineReply(replyToken, "ศูนย์เฝ้าระวังมลพิษและแจ้งเหตุ จังหวัดยโสธร ยินดีให้บริการครับ\n\nท่านสามารถ 'แจ้งเหตุ' หรือ 'เช็คสถานะ' ได้จากเมนูด้านล่างครับ");
        }

        // 2. จัดการข้อความ
        if (event.type === 'message' && event.message.type === 'text') {
          const userMessage = event.message.text.trim();

          // --- LOGIC: ตรวจสอบคุณภาพอากาศ ---
          if (userMessage === 'ตรวจสอบคุณภาพอากาศ' || userMessage === 'เช็คฝุ่น') {
             const aqi = await getPM25Data();
             if (!aqi) {
               await sendLineReply(replyToken, "ขออภัยครับ ระบบขัดข้อง กรุณาลองใหม่ภายหลัง");
               continue;
             }
             // ... (ใช้ Logic แบ่งเกณฑ์ AQI เดิมของคุณได้เลย ผมขอย่อเพื่อให้กระชับ) ...
             await sendLineReply(replyToken, `📊 ดัชนีคุณภาพอากาศ (AQI) ปัจจุบัน: ${aqi}\nตรวจสอบสถิติเพิ่มเติมได้ที่หน้า Dashboard ครับ`);
          }

          // --- ✨ LOGIC ใหม่: เช็คสถานะการแจ้งเหตุ (จากเมนู) ---
          if (userMessage === 'เช็คสถานะการแจ้งเหตุ' || userMessage === 'ติดตามเรื่อง') {
            const latestReport = await prisma.disasterReport.findFirst({
              where: { userId: lineUserId },
              orderBy: { createdAt: 'desc' }
            });

            if (!latestReport) {
              await sendLineReply(replyToken, "ท่านยังไม่มีประวัติการแจ้งเหตุในระบบครับ");
            } else {
              await sendFlexStatus(replyToken, latestReport);
            }
          }
        }
      }
    }
    return NextResponse.json({ message: 'OK' }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// --- ฟังก์ชันส่งข้อความธรรมดา ---
async function sendLineReply(replyToken: string, text: string) {
  await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${LINE_ACCESS_TOKEN}` },
    body: JSON.stringify({
      replyToken,
      messages: [{ type: 'text', text }]
    }),
  });
}

// --- ✨ ฟังก์ชันส่ง FLEX MESSAGE (การ์ดติดตามสถานะ) ---
async function sendFlexStatus(replyToken: string, report: any) {
  const statusMap: any = {
    'pending': { text: '⏳ รอรับเรื่อง', color: '#999999' },
    'processing': { text: '🏗️ กำลังดำเนินการ', color: '#1766ff' },
    'completed': { text: '✅ เสร็จสิ้น', color: '#28a745' }
  };
  const currentStatus = statusMap[report.status] || { text: report.status, color: '#000000' };

  const flexContent = {
    type: "bubble",
    body: {
      type: "box", layout: "vertical", contents: [
        { type: "text", text: "ติดตามสถานะการแจ้งเหตุ", weight: "bold", color: "#0d2b5e", size: "sm" },
        { type: "text", text: report.type, weight: "bold", size: "xl", margin: "md" },
        { type: "separator", margin: "lg" },
        { type: "box", layout: "vertical", margin: "lg", spacing: "sm", contents: [
          { type: "box", layout: "horizontal", contents: [
            { type: "text", text: "สถานะ", size: "sm", color: "#555555", flex: 0 },
            { type: "text", text: currentStatus.text, size: "sm", align: "end", weight: "bold", color: currentStatus.color }
          ]},
          { type: "box", layout: "vertical", margin: "md", backgroundColor: "#f0f0f0", paddingAll: "10px", cornerRadius: "md", contents: [
            { type: "text", text: "อัปเดตจากเจ้าหน้าที่:", size: "xs", color: "#888888", weight: "bold" },
            { type: "text", text: report.updateNote || "รอการตรวจสอบพิกัดและข้อมูลเหตุ", size: "sm", wrap: true, margin: "xs" }
          ]}
        ]}
      ]
    }
  };

  await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${LINE_ACCESS_TOKEN}` },
    body: JSON.stringify({
      replyToken,
      messages: [{ type: 'flex', altText: 'สถานะแจ้งเหตุของคุณ', contents: flexContent }]
    }),
  });
}