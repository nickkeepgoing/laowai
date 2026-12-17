/** POST /auth/signout — ออกจากระบบและล้าง cookie session · ส่ง next มาได้ (หน้าคำเชิญใช้ตอนเปลี่ยนบัญชี) */

import { NextResponse } from "next/server";
import { DEV_EMAIL_COOKIE, supabaseServer } from "@/lib/supabase/server";
import { safeNext } from "@/lib/chrome";

export async function POST(req: Request) {
  // ปุ่มออกจากระบบปกติไม่มี body formData() จึงโยน error ได้
  const next = (await req.formData().catch(() => null))?.get("next");
  const client = await supabaseServer();
  await client?.auth.signOut();
  const res = NextResponse.redirect(new URL(next ? safeNext(next) : "/", req.url), { status: 303 });
  // โหมด memory ล็อกอินด้วย cookie ของ /api/dev-login ออกจากระบบก็ต้องลบอันนี้ด้วย
  res.cookies.delete(DEV_EMAIL_COOKIE);
  return res;
}
