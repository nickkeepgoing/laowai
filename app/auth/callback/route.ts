/**
 * GET /auth/callback — ปลายทางหลังผู้ใช้ยืนยันตัวตน แลกรหัสเป็น session แล้วเขียนลง cookie ฝั่ง server
 *
 *   ?code=               Google และลิงก์ในอีเมลแบบเดิมของ Supabase (ต้องเปิดในเบราว์เซอร์เดียวกับที่ขอ)
 *   ?token_hash=&type=   ลิงก์ในอีเมลที่เปิดจากเครื่องไหนก็ได้ ต้องแก้แม่แบบอีเมลก่อน (docs/CLOUDFLARE.md)
 *
 * โทเคนไม่เคยผ่านมือ JavaScript ในเบราว์เซอร์เลย
 */

import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { FRESH_COOKIE, NEW_PASSWORD, safeNext } from "@/lib/chrome";
import { authErrorCode, loginUrl } from "@/lib/auth-error";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (k: string) => url.searchParams.get(k);
  const type = q("type");
  const hash = q("token_hash");
  const code = q("code");
  const next = type === "recovery" ? NEW_PASSWORD : safeNext(q("next"));
  // ลิงก์ตั้งรหัสผ่านที่ใช้ไม่ได้ ไม่ควรจำไว้เป็นปลายทางหลังล็อกอิน
  const fail = (e: Parameters<typeof authErrorCode>[0]) =>
    NextResponse.redirect(loginUrl(url.origin, { error: authErrorCode(e), next: next === NEW_PASSWORD ? undefined : next }));

  const refused = q("error_description") ?? q("error");
  if (refused) return fail(refused);
  const client = await supabaseServer();
  if (!client) return NextResponse.redirect(loginUrl(url.origin, { error: "setup", next }));

  const { error } =
    hash && (type === "recovery" || type === "email")
      ? await client.auth.verifyOtp({ token_hash: hash, type })
      : code
        ? await client.auth.exchangeCodeForSession(code)
        : { error: "invalid link" };
  if (error) return fail(error);

  const res = NextResponse.redirect(`${url.origin}${next}`);
  if (next === NEW_PASSWORD)
    res.cookies.set(FRESH_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", maxAge: 15 * 60, path: "/" });
  return res;
}
