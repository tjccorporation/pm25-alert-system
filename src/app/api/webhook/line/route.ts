import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

const LINE_ACCESS_TOKEN = process.env.LINE_ACCESS_TOKEN;

// ─────────────────────────────────────────────
// ดึงข้อมูล PM2.5 จาก Air4Thai
// ─────────────────────────────────────────────
async function getPM25Data(): Promise<{ aqi: number; pm25: string; pm10: string; updatedAt: Date } | null> {
  try {
    const cachedData = await prisma.aqiCache.findUnique({ where: { id: 1 } }).catch(() => null);

    const res = await fetch('http://air4thai.pcd.go.th/services/getNewAQI_JSON.php', { cache: 'no-store' });
    const data = await res.json();

    const ubonStation = data.stations.find((s: any) =>
      s.nameEN.includes("OTOP Center") || s.areaTH.includes("อุบลราชธานี")
    );

    if (ubonStation && ubonStation.AQILast) {
      const dateStr = `${ubonStation.AQILast.date}T${ubonStation.AQILast.time}:00+07:00`;
      const updateTime = new Date(dateStr);

      const pm25ValueRaw = ubonStation.AQILast.PM25.value;
      const pm10ValueRaw = ubonStation.AQILast.PM10.value;

      const pm25 = pm25ValueRaw !== "-" ? parseFloat(pm25ValueRaw) : 0;
      const pm10 = pm10ValueRaw !== "-" ? String(pm10ValueRaw) : "-";

      let realUsAqi = 0;
      if (pm25 > 0) {
        let cL = 0, cH = 12, iL = 0, iH = 50;
        if (pm25 > 12.0 && pm25 <= 35.4)   { cL = 12.1; cH = 35.4; iL = 51;  iH = 100; }
        else if (pm25 > 35.4 && pm25 <= 55.4)   { cL = 35.5; cH = 55.4; iL = 101; iH = 150; }
        else if (pm25 > 55.4 && pm25 <= 150.4)  { cL = 55.5; cH = 150.4; iL = 151; iH = 200; }
        else if (pm25 > 150.4 && pm25 <= 250.4) { cL = 150.5; cH = 250.4; iL = 201; iH = 300; }
        else if (pm25 > 250.4 && pm25 <= 350.4) { cL = 250.5; cH = 350.4; iL = 301; iH = 400; }
        else if (pm25 > 350.4)                  { cL = 350.5; cH = 500.4; iL = 401; iH = 500; }

        realUsAqi = Math.round(((iH - iL) / (cH - cL)) * (pm25 - cL) + iL);
      }

      if (!cachedData || cachedData.updatedAt.getTime() !== updateTime.getTime()) {
        await prisma.aqiCache.upsert({
          where: { id: 1 },
          update: { aqi: realUsAqi, updatedAt: updateTime },
          create: { id: 1, aqi: realUsAqi, updatedAt: updateTime }
        }).catch(() => null);
      }

      return { aqi: realUsAqi, pm25: pm25 > 0 ? pm25.toFixed(1) : "-", pm10, updatedAt: updateTime };
    }

    if (cachedData) {
      return { aqi: cachedData.aqi, pm25: "อิงจาก Cache", pm10: "-", updatedAt: cachedData.updatedAt };
    }
    return null;
  } catch (e) {
    console.error("Air4Thai Fetch Error:", e);
    return null;
  }
}

// ─────────────────────────────────────────────
// POST Webhook Handler
// ─────────────────────────────────────────────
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

        // ── Follow Event ──────────────────────────────────
        if (event.type === 'follow') {
          await prisma.lineUser.upsert({
            where: { lineUserId },
            update: { isActive: true },
            create: { lineUserId },
          });
          await sendFlexWelcome(replyToken);
          continue;
        }

        // ── Text Message ──────────────────────────────────
        if (event.type === 'message' && event.message.type === 'text') {
          const msg = event.message.text.trim();

          // ➡️ ตรวจสอบคุณภาพอากาศ
          if (['ตรวจสอบคุณภาพอากาศ', 'เช็คฝุ่น', 'เช็คฝุ่นวันนี้'].includes(msg)) {
            const aqiData = await getPM25Data();
            if (!aqiData) {
              await sendLineReply(replyToken, "⚠️ ขออภัยครับ ไม่สามารถดึงข้อมูลคุณภาพอากาศได้ในขณะนี้\nกรุณาลองใหม่อีกครั้งในอีกสักครู่");
            } else {
              await sendFlexAQI(replyToken, aqiData.aqi, aqiData.pm25, aqiData.pm10, aqiData.updatedAt);
            }
            continue;
          }

          // ➡️ ติดตามสถานะงาน
          if (['เช็คสถานะการแจ้งเหตุ', 'ติดตามเรื่อง', 'เช็คสถานะงาน'].includes(msg)) {
            const userReports = await prisma.disasterReport.findMany({
              where: { userId: lineUserId },
              orderBy: { createdAt: 'desc' },
              take: 5,
            });

            if (userReports.length === 0) {
              await sendLineReply(replyToken, "📭 ท่านยังไม่มีประวัติการแจ้งเหตุในระบบครับ\n\nกดปุ่ม \"แจ้งปัญหาในชุมชน\" เพื่อเริ่มต้นแจ้งเหตุได้เลย");
            } else {
              await sendFlexStatus(replyToken, userReports);
            }
            continue;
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

// ─────────────────────────────────────────────
// Helper: ส่ง Text ธรรมดา
// ─────────────────────────────────────────────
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
// Flex: Welcome Card (ต้อนรับผู้ใช้ใหม่)
// ─────────────────────────────────────────────
async function sendFlexWelcome(replyToken: string) {
  const bubble = {
    type: "bubble",
    size: "mega",
    header: {
      type: "box",
      layout: "vertical",
      backgroundColor: "#0d2b5e",
      paddingAll: "24px",
      contents: [
        {
          type: "box",
          layout: "horizontal",
          contents: [
            {
              type: "box",
              layout: "vertical",
              backgroundColor: "#FFFFFF22",
              cornerRadius: "50px",
              paddingStart: "12px", paddingEnd: "12px",
              paddingTop: "6px", paddingBottom: "6px",
              contents: [
                { type: "text", text: "🏙️  เทศบาลเมืองอุบลราชธานี", size: "xxs", color: "#ccddff", weight: "bold" }
              ]
            },
            { type: "filler" }
          ]
        },
        { type: "text", text: "ยินดีต้อนรับ", size: "xxl", weight: "bold", color: "#ffffff", margin: "lg" },
        { type: "text", text: "ศูนย์เฝ้าระวังมลพิษและแจ้งเหตุ", size: "sm", color: "#99bbee", margin: "xs" },
      ]
    },
    body: {
      type: "box",
      layout: "vertical",
      paddingAll: "20px",
      spacing: "md",
      contents: [
        { type: "text", text: "บริการที่ท่านสามารถใช้งานได้", size: "xs", weight: "bold", color: "#888888" },
        {
          type: "box",
          layout: "horizontal",
          margin: "md",
          contents: [
            {
              type: "box", layout: "vertical", backgroundColor: "#eef4ff", cornerRadius: "12px",
              paddingAll: "14px", flex: 1, alignItems: "center",
              contents: [
                { type: "text", text: "📍", size: "xl", align: "center" },
                { type: "text", text: "แจ้งปัญหา", size: "xs", weight: "bold", color: "#1a3a6e", margin: "sm", align: "center" },
                { type: "text", text: "ในชุมชน", size: "xxs", color: "#6688aa", align: "center" }
              ]
            },
            { type: "box", width: "10px", layout: "vertical", contents: [] },
            {
              type: "box", layout: "vertical", backgroundColor: "#eef8f2", cornerRadius: "12px",
              paddingAll: "14px", flex: 1, alignItems: "center",
              contents: [
                { type: "text", text: "🌿", size: "xl", align: "center" },
                { type: "text", text: "เช็คฝุ่น", size: "xs", weight: "bold", color: "#1a5e34", margin: "sm", align: "center" },
                { type: "text", text: "PM2.5", size: "xxs", color: "#4a8862", align: "center" }
              ]
            },
            { type: "box", width: "10px", layout: "vertical", contents: [] },
            {
              type: "box", layout: "vertical", backgroundColor: "#fff8ee", cornerRadius: "12px",
              paddingAll: "14px", flex: 1, alignItems: "center",
              contents: [
                { type: "text", text: "🔍", size: "xl", align: "center" },
                { type: "text", text: "ติดตาม", size: "xs", weight: "bold", color: "#7a4a00", margin: "sm", align: "center" },
                { type: "text", text: "สถานะงาน", size: "xxs", color: "#aa7733", align: "center" }
              ]
            }
          ]
        },
        { type: "separator", margin: "lg", color: "#eeeeee" },
        {
          type: "box", layout: "horizontal", margin: "lg",
          contents: [
            { type: "text", text: "ℹ️", size: "sm", flex: 0 },
            {
              type: "box", layout: "vertical", margin: "md", flex: 1,
              contents: [
                { type: "text", text: "กดเมนูด้านล่างเพื่อเริ่มใช้งาน", size: "sm", color: "#333333", wrap: true }
              ]
            }
          ]
        }
      ]
    },
    footer: {
      type: "box",
      layout: "vertical",
      paddingAll: "16px",
      contents: [
        {
          type: "button",
          action: { type: "message", label: "📊 ตรวจสอบคุณภาพอากาศ", text: "ตรวจสอบคุณภาพอากาศ" },
          style: "primary",
          color: "#0d2b5e",
          height: "sm"
        }
      ]
    }
  };

  await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${LINE_ACCESS_TOKEN}` },
    body: JSON.stringify({
      replyToken,
      messages: [{ type: 'flex', altText: 'ยินดีต้อนรับสู่ศูนย์เฝ้าระวังมลพิษ เทศบาลเมืองอุบลราชธานี', contents: bubble }]
    }),
  });
}

// ─────────────────────────────────────────────
// Flex: การ์ดรายงาน AQI
// ─────────────────────────────────────────────
async function sendFlexAQI(
  replyToken: string,
  aqi: number,
  pm25Value: string,
  pm10Value: string,
  updatedAt: Date
) {
  type Recommendation = { icon: string; text: string };
  type LevelConfig = {
    label: string;
    emoji: string;
    headerColor: string;
    accentColor: string;
    bgColor: string;
    iconBgColor: string;
    meterPct: number;
    situation: string;
    situationIcon: string;
    recHeader: string;
    recommendations: Recommendation[];
  };

  const getLevel = (aqi: number): LevelConfig => {

    // ─── 🌿 ดีมาก (0–50) ─────────────────────────
    if (aqi <= 50) return {
      label: "คุณภาพอากาศดี",
      emoji: "🌿",
      headerColor: "#1a7d3e",
      accentColor: "#15692f",
      bgColor: "#eafbf0",
      iconBgColor: "#c8f0d8",
      meterPct: Math.round(aqi / 3),
      situationIcon: "☀️",
      situation: "อากาศดีเยี่ยม เหมาะกับการทำกิจกรรมกลางแจ้งและท่องเที่ยว",
      recHeader: "✅ คำแนะนำด้านสุขภาพ",
      recommendations: [
        { icon: "🚴", text: "ทำกิจกรรมกลางแจ้ง ท่องเที่ยว หรือออกกำลังกายได้เต็มที่ตามปกติ" },
        { icon: "🏠", text: "เปิดหน้าต่างให้อากาศบริสุทธิ์ถ่ายเทเข้าสู่ตัวอาคาร" },
        { icon: "👨‍👩‍👧‍👦", text: "เด็ก ผู้สูงอายุ และผู้ป่วยสามารถใช้ชีวิตประจำวันได้ปกติ" },
        { icon: "🧺", text: "เหมาะสำหรับการตากผ้าหรือทำความสะอาดบ้านเปิดรับลม" },
        { icon: "💨", text: "ปิดเครื่องฟอกอากาศได้ เพื่อประหยัดไฟและพักเครื่อง" },
      ],
    };

    // ─── 🌤️ ปานกลาง (51–100) ──────────────────────
    if (aqi <= 100) return {
      label: "คุณภาพอากาศปานกลาง",
      emoji: "🌤️",
      headerColor: "#c27d00",
      accentColor: "#a36800",
      bgColor: "#fffbeb",
      iconBgColor: "#ffe9a0",
      meterPct: Math.round(25 + (aqi - 50) / 2),
      situationIcon: "🌤️",
      situation: "คุณภาพอากาศพอใช้ได้ ทำกิจกรรมกลางแจ้งได้แต่ควรเริ่มระวัง",
      recHeader: "⚠️ คำแนะนำด้านสุขภาพ",
      recommendations: [
        { icon: "🚶", text: "บุคคลทั่วไปทำกิจกรรมกลางแจ้งได้ตามปกติ ควรสังเกตอาการตนเอง" },
        { icon: "👴", text: "กลุ่มเสี่ยง (เด็ก ผู้สูงอายุ ผู้ป่วย) ควรลดระยะเวลากิจกรรมกลางแจ้ง" },
        { icon: "😷", text: "พกหน้ากากอนามัยติดตัว เผื่อเข้าพื้นที่มีฝุ่นสะสม" },
        { icon: "🪟", text: "เปิดหน้าต่างได้ แต่ควรปิดทันทีหากรู้สึกระคายเคือง" },
        { icon: "👁️", text: "หากมีอาการไอหรือระคายเคืองตา ควรหลีกเลี่ยงพื้นที่ฝุ่น" },
        { icon: "💨", text: "เริ่มเปิดเครื่องฟอกอากาศระดับเบา หากอยู่ในห้องปิดนาน" },
      ],
    };

    // ─── 🌫️ เริ่มมีผลกระทบ (101–150) ───────────────
    if (aqi <= 150) return {
      label: "เริ่มมีผลกระทบต่อสุขภาพ",
      emoji: "🌫️",
      headerColor: "#c95f0a",
      accentColor: "#a34e08",
      bgColor: "#fff3ec",
      iconBgColor: "#ffd4b5",
      meterPct: Math.round(50 + (aqi - 100)),
      situationIcon: "🌫️",
      situation: "คุณภาพอากาศเริ่มแย่ลง มีฝุ่นละอองสะสมในบรรยากาศหนาแน่นขึ้น",
      recHeader: "⚠️ คำแนะนำสำหรับกลุ่มเสี่ยง",
      recommendations: [
        { icon: "🚫", text: "กลุ่มเสี่ยงและผู้มีโรคประจำตัว ควรงดกิจกรรมกลางแจ้งโดยเด็ดขาด" },
        { icon: "⏳", text: "บุคคลทั่วไป ควรลดเวลาออกกำลังกายหรือทำงานหนักกลางแจ้ง" },
        { icon: "😷", text: "สวมหน้ากาก N95 ทุกครั้งเมื่อมีความจำเป็นต้องออกนอกอาคาร" },
        { icon: "🚪", text: "ปิดประตูหน้าต่างให้มิดชิด ป้องกันฝุ่นพัดเข้าสู่อาคาร" },
        { icon: "💨", text: "เปิดเครื่องฟอกอากาศในโหมดกรองฝุ่น PM2.5" },
        { icon: "💊", text: "ผู้ป่วยโรคหอบหืด ควรเตรียมยาพ่นประจำตัวไว้ใกล้มือเสมอ" },
      ],
    };

    // ─── ☣️ มีผลกระทบ (151–200) ─────────────────────
    if (aqi <= 200) return {
      label: "มีผลกระทบต่อสุขภาพ",
      emoji: "☣️",
      headerColor: "#b91c1c",
      accentColor: "#991818",
      bgColor: "#fff0f0",
      iconBgColor: "#ffc5c5",
      meterPct: Math.round(67 + (aqi - 150) / 1.5),
      situationIcon: "🔴",
      situation: "คุณภาพอากาศแย่มาก มีฝุ่นละอองหนาแน่น เป็นอันตรายต่อทุกคน",
      recHeader: "🚨 คำแนะนำเร่งด่วน",
      recommendations: [
        { icon: "❌", text: "หลีกเลี่ยงการออกกำลังกายและกิจกรรมกลางแจ้งทุกชนิด" },
        { icon: "😷", text: "สวมหน้ากาก N95 ที่ได้มาตรฐานทุกครั้งที่ออกนอกบ้าน" },
        { icon: "🔒", text: "ปิดประตูหน้าต่างให้สนิท เปิดเครื่องฟอกอากาศตลอดเวลา" },
        { icon: "🔥", text: "งดจุดธูป เผาขยะ หรือกิจกรรมที่ก่อให้เกิดควันเพิ่ม" },
        { icon: "🏥", text: "ดูแลเด็กและผู้สูงอายุอย่างใกล้ชิด หากมีอาการให้รีบพบแพทย์" },
        { icon: "💧", text: "ดื่มน้ำสะอาดให้มากขึ้น เพื่อช่วยร่างกายขับสารพิษ" },
        { icon: "💨", text: "เปิดเครื่องฟอกอากาศระดับสูง (Turbo) และตรวจสอบไส้กรอง" },
      ],
    };

    // ─── ☠️ อันตรายมาก (201+) ────────────────────────
    return {
      label: "อันตรายต่อสุขภาพอย่างรุนแรง",
      emoji: "☠️",
      headerColor: "#5b21b6",
      accentColor: "#4c1d95",
      bgColor: "#f5f0ff",
      iconBgColor: "#dcc8ff",
      meterPct: 100,
      situationIcon: "🟣",
      situation: "คุณภาพอากาศเป็นอันตรายสูงมาก วิกฤตฝุ่นละอองสะสมขั้นรุนแรง",
      recHeader: "🚨 คำแนะนำฉุกเฉิน",
      recommendations: [
        { icon: "🚨", text: "งดออกนอกอาคารเด็ดขาด ยกเว้นเหตุฉุกเฉินเร่งด่วนเท่านั้น" },
        { icon: "😷", text: "สวมหน้ากาก N95 ตลอดเวลา แม้อยู่ภายในบ้านที่ไม่มีเครื่องฟอก" },
        { icon: "🛡️", text: "ซีลขอบประตูหน้าต่าง เปิดเครื่องฟอกอากาศระดับสูงสุด" },
        { icon: "🚑", text: "หากมีอาการวิงเวียน แน่นหน้าอก หายใจไม่ออก ให้รีบไปพบแพทย์ทันที" },
        { icon: "🚗", text: "งดใช้รถยนต์เครื่องดีเซลเก่าหากไม่จำเป็น เพื่อลดมลพิษทับซ้อน" },
        { icon: "📱", text: "ติดตามประกาศจากภาครัฐและสถานการณ์อากาศอย่างใกล้ชิดทุกชั่วโมง" },
        { icon: "🔔", text: "แจ้งเตือนเพื่อนบ้านและผู้สูงอายุรอบข้างให้รับทราบสถานการณ์" },
        { icon: "💨", text: "เปิดเครื่องฟอกอากาศกำลังสูงสุดตลอดเวลา และหลีกเลี่ยงการเปิด-ปิดประตูบ่อยๆ"},
      ],
    };
  };

  const lv = getLevel(aqi);

  const timeStr = updatedAt.toLocaleTimeString('th-TH', {
    timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit'
  });
  const dateStr = updatedAt.toLocaleDateString('th-TH', {
    timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: '2-digit'
  });

  // แถวคำแนะนำ
  const recRows = lv.recommendations.map((rec) => ({
    type: "box",
    layout: "horizontal",
    margin: "lg",
    contents: [
      {
        type: "box",
        layout: "vertical",
        width: "40px",
        height: "40px",
        cornerRadius: "10px",
        backgroundColor: lv.iconBgColor,
        justifyContent: "center",
        alignItems: "center",
        contents: [{ type: "text", text: rec.icon, size: "lg", align: "center" }],
      },
      {
        type: "box",
        layout: "vertical",
        margin: "md",
        flex: 1,
        justifyContent: "center",
        contents: [
          { type: "text", text: rec.text, size: "sm", color: "#333333", wrap: true },
        ],
      },
    ],
  }));

  const bubble = {
    type: "bubble",
    size: "mega",

    // ── HEADER ──────────────────────────────────────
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
            { type: "text", text: "📡  สถานีตรวจวัด · จ.อุบลราชธานี", size: "xxs", color: "#dddddd", flex: 1 },
            { type: "text", text: `⏰ ${timeStr} น.`, size: "xxs", color: "#dddddd", align: "end" },
          ],
        },
        { type: "text", text: String(aqi), size: "5xl", weight: "bold", color: "#ffffff", margin: "sm" },

        // กล่อง AQI / PM2.5 / PM10
        {
          type: "box",
          layout: "horizontal",
          margin: "md",
          spacing: "sm",
          contents: [
            {
              type: "box", layout: "vertical", backgroundColor: "#FFFFFF2A",
              cornerRadius: "8px", paddingAll: "8px", alignItems: "center",
              contents: [
                { type: "text", text: "US AQI", size: "xxs", color: "#dddddd" },
                { type: "text", text: String(aqi), size: "sm", weight: "bold", color: "#ffffff" }
              ]
            },
            {
              type: "box", layout: "vertical", backgroundColor: "#FFFFFF2A",
              cornerRadius: "8px", paddingAll: "8px", alignItems: "center",
              contents: [
                { type: "text", text: "PM2.5", size: "xxs", color: "#dddddd" },
                { type: "text", text: `${pm25Value} µg`, size: "sm", weight: "bold", color: "#ffffff" }
              ]
            },
            {
              type: "box", layout: "vertical", backgroundColor: "#FFFFFF2A",
              cornerRadius: "8px", paddingAll: "8px", alignItems: "center",
              contents: [
                { type: "text", text: "PM10", size: "xxs", color: "#dddddd" },
                { type: "text", text: `${pm10Value} µg`, size: "sm", weight: "bold", color: "#ffffff" }
              ]
            }
          ]
        },

        // Badge ระดับ
        {
          type: "box",
          layout: "horizontal",
          margin: "lg",
          contents: [
            {
              type: "box", layout: "vertical", backgroundColor: "#FFFFFF2A",
              cornerRadius: "50px",
              paddingStart: "14px", paddingEnd: "14px", paddingTop: "5px", paddingBottom: "5px",
              contents: [
                { type: "text", text: `${lv.emoji}  ${lv.label}`, size: "sm", weight: "bold", color: "#ffffff" }
              ],
            },
            { type: "filler" },
          ],
        },

        // Meter bar
        {
          type: "box",
          layout: "vertical",
          margin: "md",
          contents: [
            {
              type: "box", layout: "vertical",
              contents: [{ type: "filler" }],
              backgroundColor: "#FFFFFF33", height: "6px", cornerRadius: "6px"
            },
            {
              type: "box", layout: "vertical", position: "absolute",
              contents: [{ type: "filler" }],
              backgroundColor: "#FFFFFFd9", height: "6px", cornerRadius: "6px",
              width: `${Math.min(lv.meterPct, 100)}%`
            },
          ],
        },
      ],
    },

    // ── BODY ────────────────────────────────────────
    body: {
      type: "box",
      layout: "vertical",
      paddingAll: "18px",
      spacing: "none",
      contents: [

        // กล่องความรู้ PM2.5
        {
          type: "box", layout: "horizontal", backgroundColor: "#f6f8fc",
          cornerRadius: "12px", paddingAll: "14px", spacing: "none",
          contents: [
            { type: "text", text: "🔬", size: "xl", flex: 0, margin: "none" },
            {
              type: "box", layout: "vertical", margin: "md", flex: 1,
              contents: [
                { type: "text", text: "ฝุ่น PM2.5 คืออะไร?", weight: "bold", size: "sm", color: "#0d2b5e" },
                { type: "text", text: "ฝุ่นขนาดเล็กกว่าเส้นผม 20 เท่า สามารถผ่านหน้ากากธรรมดาและเข้าสู่ปอดได้โดยตรง", size: "xxs", color: "#555555", wrap: true, margin: "xs" },
              ],
            },
          ],
        },

        { type: "separator", margin: "lg", color: "#eeeeee" },

        // กล่องสถานการณ์วันนี้
        {
          type: "box", layout: "horizontal", margin: "lg",
          contents: [
            { type: "text", text: lv.situationIcon, size: "lg", flex: 0 },
            {
              type: "box", layout: "vertical", margin: "md", flex: 1,
              contents: [
                { type: "text", text: "สถานการณ์วันนี้", weight: "bold", size: "sm", color: "#222222" },
                { type: "text", text: lv.situation, size: "xxs", color: "#555555", wrap: true, margin: "xs" },
              ],
            },
          ],
        },

        { type: "separator", margin: "lg", color: "#eeeeee" },

        // กล่องคำแนะนำ
        {
          type: "box",
          layout: "vertical",
          margin: "lg",
          backgroundColor: lv.bgColor,
          cornerRadius: "14px",
          paddingAll: "16px",
          contents: [
            { type: "text", text: lv.recHeader, weight: "bold", size: "sm", color: "#222222" },
            ...recRows,
          ],
        },
      ],
    },

    // ── FOOTER ──────────────────────────────────────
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
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${LINE_ACCESS_TOKEN}` },
    body: JSON.stringify({
      replyToken,
      messages: [{
        type: 'flex',
        altText: `ค่าฝุ่น PM2.5 วันนี้: AQI ${aqi} — ${lv.label}`,
        contents: bubble
      }]
    }),
  });
}

// ─────────────────────────────────────────────
// Flex: Carousel ติดตามสถานะแจ้งเหตุ
// ─────────────────────────────────────────────
async function sendFlexStatus(replyToken: string, reports: any[]) {
  const STATUS: Record<string, { text: string; emoji: string; icon: string; color: string; bgColor: string; badgeColor: string }> = {
    pending:    { text: "รอเจ้าหน้าที่รับเรื่อง",  emoji: "⏳", icon: "🕐", color: "#666666", bgColor: "#f5f5f5", badgeColor: "#dddddd" },
    processing: { text: "กำลังดำเนินการ",          emoji: "🔧", icon: "🏗️", color: "#0056b3", bgColor: "#e6f2ff", badgeColor: "#b3d4f5" },
    completed:  { text: "ดำเนินการเสร็จสิ้น",       emoji: "✅", icon: "🎉", color: "#10893e", bgColor: "#eaffea", badgeColor: "#a3e8b8" },
    rejected:   { text: "ปฏิเสธการแจ้งเหตุ",        emoji: "❌", icon: "📋", color: "#b91c1c", bgColor: "#ffe6e6", badgeColor: "#f5b3b3" },
  };

  const bubbles = reports.map((report) => {
    const st = STATUS[report.status] ?? { text: report.status, emoji: "📋", icon: "📄", color: "#333333", bgColor: "#eeeeee", badgeColor: "#cccccc" };
    const d = new Date(report.createdAt);
    const dateStr = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear() + 543}`;
    const timeStr = d.toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' });

    return {
      type: "bubble",
      size: "mega",

      // ── HEADER ──────────────────────────────────
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#0d2b5e",
        paddingAll: "20px",
        contents: [
          {
            type: "box",
            layout: "horizontal",
            contents: [
              {
                type: "box", layout: "vertical",
                backgroundColor: "#FFFFFF1A", cornerRadius: "50px",
                paddingStart: "10px", paddingEnd: "10px", paddingTop: "4px", paddingBottom: "4px",
                contents: [{ type: "text", text: "📋  ติดตามสถานะการแจ้งเหตุ", size: "xxs", color: "#aabbdd" }]
              },
              { type: "filler" }
            ]
          },
          { type: "text", text: "📍", size: "xl", margin: "md" },
          { type: "text", text: report.type, size: "lg", weight: "bold", color: "#ffffff", margin: "sm", wrap: true },
          {
            type: "box", layout: "horizontal", margin: "sm",
            contents: [
              { type: "text", text: `🕐 แจ้งเมื่อ ${dateStr}`, size: "xxs", color: "#99aacc", flex: 1 },
              { type: "text", text: timeStr + " น.", size: "xxs", color: "#99aacc", align: "end" },
            ]
          }
        ],
      },

      // ── BODY ────────────────────────────────────
      body: {
        type: "box",
        layout: "vertical",
        paddingAll: "18px",
        contents: [

          // สถานะปัจจุบัน
          {
            type: "box", layout: "vertical",
            contents: [
              { type: "text", text: "สถานะปัจจุบัน", size: "xxs", weight: "bold", color: "#aaaaaa" },
              {
                type: "box", layout: "horizontal", margin: "sm",
                contents: [
                  {
                    type: "box", layout: "horizontal",
                    backgroundColor: st.bgColor, cornerRadius: "50px",
                    paddingStart: "12px", paddingEnd: "14px", paddingTop: "6px", paddingBottom: "6px",
                    spacing: "sm",
                    contents: [
                      { type: "text", text: st.emoji, size: "sm" },
                      { type: "text", text: st.text, size: "sm", weight: "bold", color: st.color }
                    ],
                  },
                  { type: "filler" },
                ],
              },
            ],
          },

          { type: "separator", margin: "lg", color: "#f0f0f0" },

          // รายละเอียด
          {
            type: "box", layout: "vertical", margin: "lg", spacing: "md",
            contents: [
              { type: "text", text: "รายละเอียดการแจ้งเหตุ", size: "xxs", weight: "bold", color: "#aaaaaa" },
              {
                type: "box", layout: "horizontal", margin: "sm",
                contents: [
                  { type: "text", text: "📍", size: "sm", flex: 0 },
                  {
                    type: "box", layout: "vertical", margin: "md", flex: 1,
                    contents: [
                      { type: "text", text: "สถานที่", size: "xxs", color: "#aaaaaa" },
                      { type: "text", text: report.locationDetails || "ไม่ระบุ", size: "sm", color: "#333333", wrap: true },
                    ],
                  },
                ],
              },
              {
                type: "box", layout: "horizontal",
                contents: [
                  { type: "text", text: "📝", size: "sm", flex: 0 },
                  {
                    type: "box", layout: "vertical", margin: "md", flex: 1,
                    contents: [
                      { type: "text", text: "รายละเอียด", size: "xxs", color: "#aaaaaa" },
                      { type: "text", text: report.description || "—", size: "sm", color: "#333333", wrap: true },
                    ],
                  },
                ],
              },
            ],
          },

          // ข้อความจากเจ้าหน้าที่ (แสดงเฉพาะเมื่อมี)
          ...(report.updateNote
            ? [{
                type: "box", layout: "vertical", margin: "lg",
                backgroundColor: "#fffbeb", cornerRadius: "12px", paddingAll: "14px",
                contents: [
                  {
                    type: "box", layout: "horizontal", spacing: "sm",
                    contents: [
                      { type: "text", text: "📢", size: "sm", flex: 0 },
                      { type: "text", text: "ข้อความจากเจ้าหน้าที่", size: "xs", weight: "bold", color: "#92400e" }
                    ]
                  },
                  { type: "text", text: report.updateNote, size: "sm", color: "#555555", wrap: true, margin: "sm" },
                ],
              }]
            : []),
        ],
      },

      // ── FOOTER ──────────────────────────────────
      footer: {
        type: "box",
        layout: "vertical",
        paddingAll: "14px",
        spacing: "sm",
        contents: [
          {
            type: "button",
            action: { type: "message", label: "📍 แจ้งเรื่องใหม่", text: "แจ้งปัญหา" },
            style: "primary",
            color: "#0d2b5e",
            height: "sm",
          },
          {
            type: "button",
            action: { type: "message", label: "🔍 ดูสถานะทั้งหมด", text: "เช็คสถานะงาน" },
            style: "secondary",
            height: "sm",
          },
        ],
      },
    };
  });

  await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${LINE_ACCESS_TOKEN}` },
    body: JSON.stringify({
      replyToken,
      messages: [{
        type: 'flex',
        altText: `ประวัติการแจ้งเหตุของคุณ (${reports.length} รายการ)`,
        contents: { type: "carousel", contents: bubbles },
      }],
    }),
  });
}