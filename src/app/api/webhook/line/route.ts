import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

const LINE_ACCESS_TOKEN = process.env.LINE_ACCESS_TOKEN;
const IQAIR_API_KEY = process.env.IQAIR_API_KEY;

async function getPM25Data() {
  const CACHE_MINUTES = 15; // ⏱️ ตั้งค่าเวลา Cache 15 นาที

  try {
    // 1. ลองดึงค่าล่าสุดจาก Database (id: 1)
    const cachedData = await prisma.aqiCache.findUnique({ where: { id: 1 } });

    if (cachedData) {
      const now = new Date();
      const diffInMinutes = (now.getTime() - cachedData.updatedAt.getTime()) / (1000 * 60);

      // ✅ ถ้าเวลายังไม่เกิน 15 นาที ให้คืนค่าจาก Cache ทันที
      if (diffInMinutes < CACHE_MINUTES) {
        console.log(`🚀 Using Cache AQI: ${cachedData.aqi} (Updated ${Math.round(diffInMinutes)}m ago)`);
        return cachedData.aqi;
      }
    }

    // 2. 🌐 ถ้าไม่มี Cache หรือหมดอายุ ให้ดึงจาก IQAir API จริงๆ
    console.log("🛰️ Fetching new data from IQAir API...");
    const url = `https://api.airvisual.com/v2/nearest_city?lat=15.2287&lon=104.8564&key=${IQAIR_API_KEY}`;
    const res = await fetch(url);
    const result = await res.json();

    if (result.status === "success") {
      const newAqi = result.data.current.pollution.aqius;

      // 3. 💾 บันทึกค่าใหม่ลง Database เพื่อทำ Cache รอบถัดไป
      await prisma.aqiCache.upsert({
        where: { id: 1 },
        update: { aqi: newAqi },
        create: { id: 1, aqi: newAqi },
      });

      return newAqi;
    }
    
    // ถ้า API พังแต่มี Cache เก่า ให้ใช้ของเก่าไปก่อนดีกว่าไม่ขึ้นอะไรเลย
    return cachedData ? cachedData.aqi : null;

  } catch (e) {
    console.error("AQI Cache/Fetch Error:", e);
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

    if (events?.length > 0) {
      for (const event of events) {
        const lineUserId = event.source.userId;
        const replyToken = event.replyToken;
        if (!lineUserId) continue;

        if (event.type === 'follow') {
          await prisma.lineUser.upsert({
            where: { lineUserId },
            update: { isActive: true },
            create: { lineUserId },
          });
          await sendLineReply(replyToken,
            "ยินดีต้อนรับสู่ ศูนย์เฝ้าระวังมลพิษและแจ้งเหตุ เทศบาลเมืองอุบลราชธานี 🏙️\n\nกดเมนูด้านล่างเพื่อ:\n📍 แจ้งปัญหาในชุมชน\n📊 เช็คค่าฝุ่น PM2.5\n🔍 ติดตามสถานะงาน"
          );
        }

        if (event.type === 'message' && event.message.type === 'text') {
          const msg = event.message.text.trim();

          if (['ตรวจสอบคุณภาพอากาศ', 'เช็คฝุ่น', 'เช็คฝุ่นวันนี้'].includes(msg)) {
            const aqi = await getPM25Data();
            if (!aqi) {
              await sendLineReply(replyToken, "ขออภัยครับ ไม่สามารถเชื่อมต่อสถานีวัดคุณภาพอากาศได้ในขณะนี้ กรุณาลองใหม่ภายหลังครับ 😥");
              continue;
            }
            await sendFlexAQI(replyToken, aqi);
          }

          if (['เช็คสถานะการแจ้งเหตุ', 'ติดตามเรื่อง', 'เช็คสถานะงาน'].includes(msg)) {
            const userReports = await prisma.disasterReport.findMany({
              where: { userId: lineUserId },
              orderBy: { createdAt: 'desc' },
              take: 5,
            });

            if (userReports.length === 0) {
              await sendLineReply(replyToken, "ท่านยังไม่มีประวัติการแจ้งเหตุในระบบครับ 📭");
            } else {
              await sendFlexStatus(replyToken, userReports);
            }
          }
        }
      }
    }
    return NextResponse.json({ message: 'OK' }, { status: 200 });
  } catch (error) {
    console.error("Webhook Error:", error);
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
    body: JSON.stringify({ replyToken, messages: [{ type: 'text', text }] }),
  });
}

// ─────────────────────────────────────────────
// Flex: การ์ดรายงาน AQI
// ─────────────────────────────────────────────
async function sendFlexAQI(replyToken: string, aqi: number) {
  type Recommendation = {
    icon: string;
    text: string;
    linkLabel?: string;
  };

  type LevelConfig = {
    label: string;
    emoji: string;
    headerColor: string;
    accentColor: string;
    bgColor: string;
    meterPct: number;
    situation: string;
    recommendations: Recommendation[];
  };

  const getLevel = (aqi: number): LevelConfig => {
    if (aqi <= 50) return {
      label: "คุณภาพอากาศดี",
      emoji: "🟢",
      headerColor: "#1a7d3e",
      accentColor: "#15692f",
      bgColor: "#eafbf0",
      meterPct: Math.round(aqi / 3),
      situation: "อากาศดีเยี่ยม เหมาะกับการทำกิจกรรมกลางแจ้งและท่องเที่ยว",
      recommendations: [
        { icon: "🚴", text: "สามารถออกกำลังกายกลางแจ้งได้ตามปกติ" },
        { icon: "🪟", text: "เปิดหน้าต่างรับอากาศบริสุทธิ์ได้เลย" },
        { icon: "🌳", text: "เหมาะสำหรับกิจกรรมกลางแจ้งทุกประเภท" },
      ],
    };

    if (aqi <= 100) return {
      label: "คุณภาพอากาศปานกลาง",
      emoji: "🟡",
      headerColor: "#c27d00",
      accentColor: "#a36800",
      bgColor: "#fffbeb",
      meterPct: Math.round(25 + (aqi - 50) / 2),
      situation: "คุณภาพอากาศพอใช้ได้ สามารถทำกิจกรรมกลางแจ้งได้แต่ควรระวัง",
      recommendations: [
        { icon: "🚴", text: "ลดระยะเวลาออกกำลังกายกลางแจ้งในช่วงฝุ่นสูง" },
        { icon: "😷", text: "กลุ่มที่อ่อนไหวควรสวมหน้ากากอนามัย", linkLabel: "หาหน้ากากอนามัย" },
        { icon: "🪟", text: "สังเกตอาการผิดปกติของระบบทางเดินหายใจ" },
      ],
    };

    if (aqi <= 150) return {
      label: "เริ่มมีผลกระทบต่อสุขภาพ",
      emoji: "🟠",
      headerColor: "#c95f0a",
      accentColor: "#a34e08",
      bgColor: "#fff3ec",
      meterPct: Math.round(50 + (aqi - 100)),
      situation: "คุณภาพอากาศเริ่มแย่ลง มีฝุ่นละอองสะสมในบรรยากาศ",
      recommendations: [
        { icon: "🚴", text: "ลดการออกกำลังกายกลางแจ้ง" },
        { icon: "🪟", text: "ปิดหน้าต่างเพื่อหลีกเลี่ยงอากาศภายนอกที่สกปรก", linkLabel: "รับเครื่องตรวจวัด" },
        { icon: "😷", text: "กลุ่มที่อ่อนไหวควรสวมหน้ากากภายนอกบ้าน", linkLabel: "หาหน้ากากอนามัย" },
        { icon: "🌬️", text: "เปิดเครื่องฟอกอากาศ", linkLabel: "รับเครื่องฟอกอากาศ" },
      ],
    };

    if (aqi <= 200) return {
      label: "มีผลกระทบต่อสุขภาพ",
      emoji: "🔴",
      headerColor: "#b91c1c",
      accentColor: "#991818",
      bgColor: "#fff0f0",
      meterPct: Math.round(67 + (aqi - 150) / 1.5),
      situation: "คุณภาพอากาศแย่มาก มีฝุ่นละอองหนาแน่น",
      recommendations: [
        { icon: "🚫", text: "หลีกเลี่ยงกิจกรรมกลางแจ้งทุกชนิด" },
        { icon: "🪟", text: "ปิดประตูหน้าต่างให้มิดชิด", linkLabel: "รับเครื่องตรวจวัด" },
        { icon: "😷", text: "สวมหน้ากาก N95 เมื่อต้องออกนอกอาคาร", linkLabel: "หาหน้ากาก N95" },
        { icon: "🌬️", text: "เปิดเครื่องฟอกอากาศตลอดเวลา", linkLabel: "รับเครื่องฟอกอากาศ" },
      ],
    };

    return {
      label: "อันตรายต่อสุขภาพอย่างรุนแรง",
      emoji: "🟣",
      headerColor: "#5b21b6",
      accentColor: "#4c1d95",
      bgColor: "#f5f0ff",
      meterPct: 100,
      situation: "คุณภาพอากาศเป็นอันตรายสูงมาก",
      recommendations: [
        { icon: "🚫", text: "งดกิจกรรมกลางแจ้งเด็ดขาด" },
        { icon: "🏠", text: "อยู่ในอาคาร ปิดประตูหน้าต่างให้มิดชิดตลอดเวลา" },
        { icon: "😷", text: "สวมหน้ากาก N95 ตลอดเวลาแม้อยู่ในบ้าน", linkLabel: "หาหน้ากาก N95" },
        { icon: "🌬️", text: "เปิดเครื่องฟอกอากาศและตรวจสอบ AQI ทุกชั่วโมง", linkLabel: "รับเครื่องฟอกอากาศ" },
      ],
    };
  };

  const lv = getLevel(aqi);
  const now = new Date();
  const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });

  // Build recommendation rows
  const recRows = lv.recommendations.map((rec) => ({
    type: "box",
    layout: "horizontal",
    margin: "lg",
    contents: [
      {
        type: "box",
        layout: "vertical",
        width: "44px",
        height: "44px",
        cornerRadius: "10px",
        backgroundColor: lv.bgColor,
        justifyContent: "center",
        alignItems: "center",
        contents: [
          {
            type: "text",
            text: rec.icon,
            size: "lg",
            align: "center",
          },
        ],
      },
      {
        type: "box",
        layout: "vertical",
        margin: "md",
        flex: 1,
        contents: [
          {
            type: "text",
            text: rec.text,
            size: "sm",
            color: "#333333",
            wrap: true,
          },
          ...(rec.linkLabel
            ? [{
                type: "text",
                text: rec.linkLabel,
                size: "xxs",
                color: lv.accentColor,
                margin: "xs",
              }]
            : []),
        ],
      },
    ],
  }));

  const bubble = {
    type: "bubble",
    size: "mega",

    // ── HEADER ──────────────────────────────────────────────
    header: {
      type: "box",
      layout: "vertical",
      backgroundColor: lv.headerColor,
      paddingAll: "20px",
      contents: [
        {
          type: "box",
          layout: "horizontal",
          contents: [
            { type: "text", text: "สถานีตรวจวัด · จังหวัดอุบลราชธานี", size: "xxs", color: "#dddddd", flex: 1 },
            { type: "text", text: `⏰ ${timeStr} น.`, size: "xxs", color: "#dddddd", align: "end" },
          ],
        },
        { type: "text", text: String(aqi), size: "5xl", weight: "bold", color: "#ffffff", margin: "sm" },
        { type: "text", text: "ดัชนีคุณภาพอากาศ (AQI)", size: "xxs", color: "#dddddd", margin: "none" },
        {
          type: "box",
          layout: "horizontal",
          margin: "md",
          contents: [
            {
              type: "box",
              layout: "vertical",
              contents: [{ type: "text", text: `${lv.emoji}  ${lv.label}`, size: "sm", weight: "bold", color: "#ffffff" }],
              backgroundColor: "#FFFFFF33",
              cornerRadius: "50px",
              paddingStart: "14px", paddingEnd: "14px", paddingTop: "5px", paddingBottom: "5px",
            },
            { type: "filler" },
          ],
        },
        // Progress bar
        {
          type: "box",
          layout: "vertical",
          margin: "md",
          contents: [
            {
              type: "box",
              layout: "vertical",
              contents: [{ type: "filler" }],
              backgroundColor: "#FFFFFF33",
              height: "5px",
              cornerRadius: "5px",
            },
            {
              type: "box",
              layout: "vertical",
              position: "absolute",
              contents: [{ type: "filler" }],
              backgroundColor: "#FFFFFFd9",
              height: "5px",
              cornerRadius: "5px",
              width: `${Math.min(lv.meterPct, 100)}%`,
            },
          ],
        },
        {
          type: "box",
          layout: "horizontal",
          margin: "xs",
          contents: [
            { type: "text", text: "ดีมาก",   size: "xxs", color: "#dddddd", flex: 1 },
            { type: "text", text: "ปานกลาง", size: "xxs", color: "#dddddd", flex: 1, align: "center" },
            { type: "text", text: "อันตราย", size: "xxs", color: "#dddddd", flex: 1, align: "end" },
          ],
        },
      ],
    },

    // ── BODY ────────────────────────────────────────────────
    body: {
      type: "box",
      layout: "vertical",
      paddingAll: "18px",
      spacing: "none",
      contents: [
        // PM2.5 info box
        {
          type: "box",
          layout: "horizontal",
          backgroundColor: "#f6f8fc",
          cornerRadius: "10px",
          paddingAll: "14px",
          spacing: "none",
          contents: [
            { type: "text", text: "🔬", size: "xl", flex: 0, margin: "none" },
            {
              type: "box",
              layout: "vertical",
              margin: "md",
              flex: 1,
              contents: [
                { type: "text", text: "ฝุ่น PM 2.5 คืออะไร?", weight: "bold", size: "sm", color: "#0d2b5e" },
                { type: "text", text: "ฝุ่นละอองขนาดไม่เกิน 2.5 ไมครอน เล็กกว่าเส้นผม 20 เท่า สามารถผ่านหน้ากากอนามัยธรรมดาและเข้าสู่ปอดได้โดยตรง", size: "xxs", color: "#555555", wrap: true, margin: "xs" },
              ],
            },
          ],
        },

        { type: "separator", margin: "lg", color: "#f0f0f0" },

        // Situation
        {
          type: "box",
          layout: "horizontal",
          margin: "lg",
          contents: [
            { type: "text", text: "💡", size: "lg", flex: 0 },
            {
              type: "box",
              layout: "vertical",
              margin: "md",
              flex: 1,
              contents: [
                { type: "text", text: "สถานการณ์วันนี้", weight: "bold", size: "sm", color: "#222222" },
                { type: "text", text: lv.situation, size: "xxs", color: "#555555", wrap: true, margin: "xs" },
              ],
            },
          ],
        },

        { type: "separator", margin: "lg", color: "#f0f0f0" },

        // ── คำแนะนำด้านสุขภาพ ──
        {
          type: "box",
          layout: "vertical",
          margin: "lg",
          backgroundColor: lv.bgColor,
          cornerRadius: "12px",
          paddingAll: "16px",
          contents: [
            {
              type: "text",
              text: "คำแนะนำด้านสุขภาพ",
              weight: "bold",
              size: "sm",
              color: "#222222",
            },
            ...recRows,
          ],
        },
      ],
    },

    // ── FOOTER ──────────────────────────────────────────────
    footer: {
      type: "box",
      layout: "horizontal",
      paddingAll: "14px",
      backgroundColor: "#f8f9fc",
      contents: [
        { type: "text", text: "● Live", size: "xxs", color: "#4ade80", weight: "bold", flex: 1 },
        { type: "text", text: `อัปเดต ${timeStr} น. · ${dateStr}`, size: "xxs", color: "#aaaaaa", align: "end" },
      ],
    },
  };

  await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${LINE_ACCESS_TOKEN}`,
    },
    body: JSON.stringify({
      replyToken,
      messages: [{ type: 'flex', altText: `ค่าฝุ่น PM2.5 วันนี้: AQI ${aqi} — ${lv.label}`, contents: bubble }],
    }),
  });
}

// ─────────────────────────────────────────────
// Flex: การ์ด Carousel ติดตามสถานะแจ้งเหตุ
// ─────────────────────────────────────────────
async function sendFlexStatus(replyToken: string, reports: any[]) {
  const STATUS: Record<string, { text: string; emoji: string; color: string; bgColor: string }> = {
    pending:    { text: "รอเจ้าหน้าที่รับเรื่อง",  emoji: "⏳", color: "#666666",    bgColor: "#f5f5f5" },
    processing: { text: "กำลังดำเนินการ",          emoji: "🏗️", color: "#0056b3", bgColor: "#e6f2ff" },
    completed:  { text: "ดำเนินการเสร็จสิ้น",       emoji: "✅", color: "#10893e", bgColor: "#eaffea" },
    rejected:   { text: "ปฏิเสธการแจ้งเหตุ",        emoji: "❌", color: "#b91c1c", bgColor: "#ffe6e6" },
  };

  const bubbles = reports.map((report) => {
    const st = STATUS[report.status] ?? { text: report.status, emoji: "📋", color: "#333333", bgColor: "#eeeeee" };
    const d  = new Date(report.createdAt);
    const dateStr = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear() + 543}`;

    return {
      type: "bubble",
      size: "mega",

      // ── HEADER ────────────────────────────────────────────
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#0d2b5e",
        paddingAll: "20px",
        contents: [
          { type: "text", text: "📍  ติดตามสถานะการแจ้งเหตุ", size: "xxs", color: "#cccccc", weight: "bold" },
          { type: "text", text: report.type, size: "xl", weight: "bold", color: "#ffffff", margin: "sm", wrap: true },
          { type: "text", text: `แจ้งเมื่อ ${dateStr}`, size: "xxs", color: "#aaaaaa", margin: "xs" },
        ],
      },

      // ── BODY ──────────────────────────────────────────────
      body: {
        type: "box",
        layout: "vertical",
        paddingAll: "18px",
        contents: [
          {
            type: "box",
            layout: "vertical",
            contents: [
              { type: "text", text: "สถานะปัจจุบัน", size: "xxs", weight: "bold", color: "#aaaaaa" },
              {
                type: "box",
                layout: "horizontal",
                margin: "sm",
                contents: [
                  {
                    type: "box",
                    layout: "vertical",
                    backgroundColor: st.bgColor,
                    cornerRadius: "50px",
                    paddingStart: "14px", paddingEnd: "14px", paddingTop: "6px", paddingBottom: "6px",
                    contents: [{ type: "text", text: `${st.emoji}  ${st.text}`, size: "sm", weight: "bold", color: st.color }],
                  },
                  { type: "filler" },
                ],
              },
            ],
          },
          { type: "separator", margin: "lg", color: "#f0f0f0" },
          {
            type: "box",
            layout: "vertical",
            margin: "lg",
            spacing: "sm",
            contents: [
              { type: "text", text: "รายละเอียด", size: "xxs", weight: "bold", color: "#aaaaaa" },
              {
                type: "box",
                layout: "horizontal",
                margin: "sm",
                contents: [
                  { type: "text", text: "📍", size: "sm", flex: 0 },
                  {
                    type: "box",
                    layout: "vertical",
                    margin: "md",
                    flex: 1,
                    contents: [
                      { type: "text", text: "สถานที่", size: "xxs", color: "#aaaaaa" },
                      { type: "text", text: report.locationDetails || "ไม่ระบุ", size: "sm", color: "#333333", wrap: true },
                    ],
                  },
                ],
              },
              {
                type: "box",
                layout: "horizontal",
                contents: [
                  { type: "text", text: "📝", size: "sm", flex: 0 },
                  {
                    type: "box",
                    layout: "vertical",
                    margin: "md",
                    flex: 1,
                    contents: [
                      { type: "text", text: "รายละเอียด", size: "xxs", color: "#aaaaaa" },
                      { type: "text", text: report.description || "—", size: "sm", color: "#333333", wrap: true },
                    ],
                  },
                ],
              },
            ],
          },
          ...(report.updateNote
            ? [
                {
                  type: "box",
                  layout: "vertical",
                  margin: "lg",
                  backgroundColor: "#fffbeb",
                  cornerRadius: "10px",
                  paddingAll: "14px",
                  contents: [
                    { type: "text", text: "📢  ข้อความจากเจ้าหน้าที่", size: "xxs", weight: "bold", color: "#92400e" },
                    { type: "text", text: report.updateNote, size: "sm", color: "#555555", wrap: true, margin: "sm" },
                  ],
                },
              ]
            : []),
        ],
      },

      // ── FOOTER ────────────────────────────────────────────
      footer: {
        type: "box",
        layout: "vertical",
        paddingAll: "14px",
        contents: [
          {
            type: "button",
            action: { type: "message", label: "แจ้งเรื่องใหม่", text: "แจ้งปัญหา" },
            style: "primary",
            color: "#0d2b5e",
            height: "sm",
          },
        ],
      },
    };
  });

  await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${LINE_ACCESS_TOKEN}`,
    },
    body: JSON.stringify({
      replyToken,
      messages: [
        {
          type: 'flex',
          altText: `ประวัติการแจ้งเหตุของคุณ (${reports.length} รายการ)`,
          contents: { type: "carousel", contents: bubbles },
        },
      ],
    }),
  });
}