/**
 * GET /auth/callback — ปลายทางหลังผู้ใช้ยืนยันตัวตน
 *
 * Google OAuth และ magic link จะส่งผู้ใช้กลับมาที่นี่พร้อม ?code=
 * เราแลก code เป็น session แล้วเขียนลง cookie (httpOnly) ฝั่ง server
 * โทเคนจึงไม่เคยผ่านมือ JavaScript ในเบราว์เซอร์เลย
 */

import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { safeNext } from "@/lib/chrome";
import { authErrorThai, loginUrl } from "@/lib/auth-error";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  const oauthError = url.searchParams.get("error_description") ?? url.searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      loginUrl(url.origin, { error: authErrorThai(oauthError), next })
    );
  }

  if (!code) {
    return NextResponse.redirect(
      loginUrl(url.origin, { error: "ลิงก์เข้าสู่ระบบไม่สมบูรณ์", next })
    );
  }

  const client = await supabaseServer();
  if (!client) {
    return NextResponse.redirect(
      loginUrl(url.origin, { error: "ยังไม่ได้ตั้งค่า Supabase", next })
    );
  }

  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(
      loginUrl(url.origin, { error: authErrorThai(error.message), next })
    );
  }

  return NextResponse.redirect(`${url.origin}${next}`);
}
