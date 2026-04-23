import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Missing Supabase configuration");
    }

    // 1. สร้าง Supabase Client ตรงๆ (ไม่ผ่าน Prisma เพื่อเลี่ยง Type Error ตอน Build)
    const supabase = createClient(supabaseUrl, supabaseKey);

    // 2. ใช้ .select('*') เพื่อให้มันดึงทุกคอลัมน์มาเอง (ไม่ต้องระบุ lat/latitude ให้เหนื่อย)
    const { data, error } = await supabase
      .from('disaster_reports')
      .select('*') 
      .eq('status', 'pending');

    if (error) {
      console.error("❌ Supabase Query Error:", error);
      throw error;
    }

    // 3. ส่งข้อมูลออกไป
    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error("🚨 Fetch Reports Error Detail:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}