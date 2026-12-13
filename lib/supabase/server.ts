import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabase } from "@/lib/env";

/**
 * Supabase client ฝั่ง server ที่ผูกกับ cookie ของผู้ใช้
 *
 * ใช้ cookie แทน localStorage เพราะเราต้องการให้ server component
 * (หน้า /library, /interview/[id]) รู้ว่าใครล็อกอินอยู่ โดยไม่ต้องรอ JS ฝั่ง browser
 * และทำให้ RLS ที่อิง auth.uid() ทำงานจาก API route ได้ด้วย
 */
export async function supabaseServer() {
  if (!hasSupabase()) return null;
  const store = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // server component เขียน cookie ไม่ได้ — middleware จะ refresh session ให้แทน
        }
      },
    },
  });
}

/** cookie ระบุตัวตนสำหรับโหมด memory เท่านั้น (ตั้งผ่าน /api/dev-login) */
export const DEV_EMAIL_COOKIE = "laowai_dev_email";

/** ผู้ใช้ที่ล็อกอินอยู่ หรือ null ถ้ายังไม่ล็อกอิน */
export async function currentUser(): Promise<User | null> {
  const client = await supabaseServer();
  if (!client) {
    /*
     * โหมด memory (ไม่มี Supabase) ไม่มีระบบล็อกอินจริง จึงใช้ cookie จาก /api/dev-login แทน
     * เพื่อให้ลองหน้า /library และเส้นทางทั้งแอปบนเครื่องตัวเองได้
     * ⚠️ ปิดตายบน production — ถ้า Supabase หลุดบนเว็บจริง ต้องไม่มีใครตั้ง cookie แล้วกลายเป็นคนอื่นได้
     */
    if (process.env.NODE_ENV === "production") return null;
    const email = (await cookies()).get(DEV_EMAIL_COOKIE)?.value?.toLowerCase();
    if (!email) return null;
    return { id: `dev:${email}`, email, user_metadata: { full_name: email.split("@")[0] } } as unknown as User;
  }
  const { data } = await client.auth.getUser();
  return data.user ?? null;
}
