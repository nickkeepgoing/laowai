/** POST /auth/signout — ออกจากระบบและล้าง cookie session */

import { NextResponse } from "next/server";
import { DEV_EMAIL_COOKIE, supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const client = await supabaseServer();
  await client?.auth.signOut();
  const res = NextResponse.redirect(new URL("/", req.url), { status: 303 });
  // โหมด memory ล็อกอินด้วย cookie ของ /api/dev-login ออกจากระบบก็ต้องลบอันนี้ด้วย
  res.cookies.delete(DEV_EMAIL_COOKIE);
  return res;
}
