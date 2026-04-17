import { createClient } from '@supabase/supabase-js';

// 1. PROJECT_URL: ดูในรูปที่ 4 แถวบนสุด (Project URL)
const supabaseUrl = 'NEXT_PUBLIC_SUPABASE_URL=https://zxfmvwozpjwocsxthkpe.supabase.co'; 

// 2. ANON_KEY: ดูในรูปที่ 4 ตรง Publishable key (ที่ขึ้นต้นด้วย sb_publishable...)
const supabaseAnonKey = 'sb_publishable_LZis-5LbhQ9tFa6P4LiyCA_fxtkyaCE'; 
const finalUrl = supabaseUrl && supabaseUrl.startsWith('http') 
  ? supabaseUrl 
  : 'https://placeholder-project.supabase.co';

const finalKey = supabaseAnonKey || 'placeholder-key';

if (!supabaseUrl) {
  console.warn("⚠️ Supabase URL is missing - Using placeholder for build time");
}

export const supabase = createClient(finalUrl, finalKey);