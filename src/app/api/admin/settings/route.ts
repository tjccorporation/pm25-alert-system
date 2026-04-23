import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma'; // เช็คจุดให้ตรงกับโฟลเดอร์คุณนะครับ

export async function GET() {
  try {
    const settings = await prisma.systemSetting.findMany();
    
    // ✨ เติม Type Record<string, string> เข้าไปให้ TypeScript เลิกบ่น
    const config = settings.reduce((acc: Record<string, string>, curr) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {});

    return NextResponse.json({ success: true, data: config });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    
    for (const [key, value] of Object.entries(body)) {
      await prisma.systemSetting.upsert({
        where: { key },
        update: { value: String(value) },
        create: { key, value: String(value) },
      });
    }

    return NextResponse.json({ success: true, message: 'Settings saved' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}