export const dynamic = 'force-dynamic'; // ✨ เพิ่มบรรทัดนี้เพื่อแก้ Build Error

import { NextResponse } from 'next/server';
import { supabase } from '../../../.././lib/supabase'; 

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { lat, lng, radius, message, category } = body;
    const LINE_TOKEN = process.env.LINE_ACCESS_TOKEN;

    if (!LINE_TOKEN) throw new Error("Missing LINE_ACCESS_TOKEN");

    // 1. เรียกใช้ Database Function (RPC) ใน Supabase
    const { data: users, error: rpcError } = await supabase.rpc('get_users_in_radius', {
      target_lat: lat,
      target_lng: lng,
      radius_meters: parseFloat(radius)
    });

    if (rpcError) throw rpcError;

    const userIds = users?.map((u: any) => u.line_user_id) || [];

    if (userIds.length === 0) {
      return NextResponse.json({ 
        success: true, 
        message: "ไม่พบผู้ใช้ในรัศมีที่เลือก", 
        count: 0 
      });
    }

    // 2. เตรียมข้อความแจ้งเตือน
    const thaiTime = new Date().toLocaleString('th-TH', { 
      timeZone: 'Asia/Bangkok',
      hour: '2-digit',
      minute: '2-digit'
    });

    const broadcastMessage = `📢 ประกาศด่วนในพื้นที่ของคุณ (${category})\n⏰ เวลาแจ้งเหตุ: ${thaiTime} น.\n\n📌 รายละเอียด: ${message}\n\n*แจ้งเตือนเฉพาะผู้ที่อยู่ในรัศมีที่ได้รับผลกระทบ*`;

    // 3. ส่ง LINE Multicast
    const lineRes = await fetch('https://api.line.me/v2/bot/message/multicast', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${LINE_TOKEN}`,
      },
      body: JSON.stringify({
        to: userIds,
        messages: [{ type: 'text', text: broadcastMessage }],
      }),
    });

    if (!lineRes.ok) {
      const errorData = await lineRes.json();
      throw new Error(JSON.stringify(errorData));
    }

    return NextResponse.json({ 
      success: true, 
      count: userIds.length,
      message: `ส่งแจ้งเตือนหา ${userIds.length} คนในพื้นที่เรียบร้อยแล้ว`
    });

  } catch (error: any) {
    console.error("Broadcast Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}