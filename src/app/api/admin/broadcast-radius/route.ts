export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/supabase'; 
import https from 'https';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const { lat, lng, radius, message, category } = body;
    const LINE_TOKEN = process.env.LINE_ACCESS_TOKEN;

    if (!LINE_TOKEN) throw new Error("Missing LINE_ACCESS_TOKEN");

    // 1. เรียกใช้ Database Function (RPC) ใน Supabase
    // ตรวจสอบให้แน่ใจว่าได้รัน SQL Function ใน Supabase Dashboard แล้วนะครับ
    const { data: users, error: rpcError } = await supabase.rpc('get_users_in_radius', {
      target_lat: lat,
      target_lng: lng,
      radius_meters: parseFloat(radius)
    });

    if (rpcError) throw rpcError;

    // ดึงเฉพาะ line_user_id และจำกัดที่ 500 คน (ตามขีดจำกัดของ LINE Multicast)
    const userIds: string[] = users?.map((u: any) => u.line_user_id).slice(0, 500) || [];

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

    const postData = JSON.stringify({
      to: userIds,
      messages: [{ type: 'text', text: broadcastMessage }],
    });

    // 3. ส่ง LINE Multicast ผ่าน Native HTTPS (ป้องกัน fetch failed ในบาง Network)
    return new Promise<NextResponse>((resolve) => {
      const options = {
        hostname: 'api.line.me',
        port: 443,
        path: '/v2/bot/message/multicast',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${LINE_TOKEN}`,
          'Content-Length': Buffer.byteLength(postData)
        }
      };

      const req = https.request(options, (res) => {
        let responseBody = '';
        res.on('data', (chunk) => { responseBody += chunk; });
        res.on('end', () => {
          if (res.statusCode === 200) {
            resolve(NextResponse.json({ 
              success: true, 
              count: userIds.length,
              message: `ส่งแจ้งเตือนหา ${userIds.length} คนในพื้นที่เรียบร้อยแล้ว`
            }));
          } else {
            console.error("LINE Error Response:", responseBody);
            resolve(NextResponse.json({ 
              success: false, 
              error: `LINE API Error: ${res.statusCode}` 
            }, { status: 500 }));
          }
        });
      });

      req.on('error', (e) => {
        resolve(NextResponse.json({ success: false, error: `Network Error: ${e.message}` }, { status: 500 }));
      });

      req.write(postData);
      req.end();
    });

  } catch (error: any) {
    console.error("Broadcast Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}