import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({ error: "Missing Config" }, { status: 500 });
    }

    // ✨ ใช้ Supabase Client ตรงๆ เพื่อเลี่ยง Error ของ Prisma ตอน Build
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data, error } = await supabase
      .from('disaster_reports')
      .select('*') 
      .eq('status', 'pending');

    if (error) throw error;

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}