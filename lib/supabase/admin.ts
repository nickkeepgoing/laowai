import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL, hasServiceRole } from "@/lib/env";

/**
 * Supabase client ที่ใช้กุญแจผู้ดูแล (ข้าม RLS)
 *
 * ⚠️ import ได้จาก lib/store.ts ที่เดียว และเรียกได้เฉพาะในฟังก์ชันที่รับ Admin
 * (ซึ่งสร้างได้จาก requireAdmin() เท่านั้น ดู lib/admin.ts)
 * ไม่ผูก cookie ของผู้ใช้ เพราะกุญแจนี้ไม่ได้เป็นตัวแทนของใคร
 */
let cached: SupabaseClient | null = null;

export function supabaseAdmin(): SupabaseClient | null {
  if (!hasServiceRole()) return null;
  cached ??= createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}
