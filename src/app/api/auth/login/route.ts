import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function POST(request: Request) {
  const { username, password } = await request.json();

  // กำหนด Username/Password เบื้องต้น (แนะนำให้เก็บใน .env ในภายหลัง)
  const ADMIN_USER = "ubonadmin"; // เปลี่ยนเป็นชื่อผู้ใช้ที่คุณต้องการ
  const ADMIN_PASS = "123456789"; // เปลี่ยนเป็นรหัสที่คุณต้องการ

  if (username === ADMIN_USER && password === ADMIN_PASS) {
    // ถ้าถูก ให้สร้าง Cookie ชื่อ 'admin_session'
    const cookieStore = await cookies();
    cookieStore.set('admin_session', 'authenticated', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24, // อยู่ได้ 1 วัน
      path: '/',
    });

    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ success: false }, { status: 401 });
}