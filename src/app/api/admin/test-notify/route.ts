import { NextResponse } from 'next/server';

export async function POST(): Promise<NextResponse> {
  try {
    // 💡 สำหรับ Messaging API ต้องใช้ Channel Access Token (Long-lived) จาก LINE Developers
    const lineToken = process.env.LINE_ACCESS_TOKEN; 
    
    if (!lineToken) {
      return NextResponse.json({ success: false, error: 'ไม่พบ LINE_ACCESS_TOKEN ในระบบ' }, { status: 400 });
    }

    const messageText = `🔔 ทดสอบระบบแจ้งเตือน PM2.5 🔔\n\nนี่คือข้อความทดสอบจากหน้า Admin\nระบบเชื่อมต่อกับ LINE Messaging API สำเร็จแล้ว! ✅\n\n🕒 เวลา: ${new Date().toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok' })} น.`;

    // ✨ เปลี่ยนรูปแบบ Payload ให้ตรงกับ Messaging API
    const bodyData = JSON.stringify({
      messages: [
        {
          type: "text",
          text: messageText
        }
      ]
    });

    // ✨ เปลี่ยน URL เป็นของ Messaging API (Broadcast)
    const res = await fetch('https://api.line.me/v2/bot/message/broadcast', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json', // เปลี่ยนจาก x-www-form-urlencoded เป็น json
        'Authorization': `Bearer ${lineToken}`
      },
      body: bodyData,
      cache: 'no-store'
    });

    const responseData = await res.json().catch(() => ({}));

    if (res.ok) {
      return NextResponse.json({ success: true, message: 'ส่งข้อความทดสอบสำเร็จ' });
    } else {
      throw new Error(`LINE API: ${responseData.message || res.statusText}`);
    }

  } catch (error: any) {
    console.error("🚨 Test Notify Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}