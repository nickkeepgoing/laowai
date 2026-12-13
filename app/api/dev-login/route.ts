/**
 * GET /api/dev-login?email=...&next=/admin — ระบุตัวตนในโหมด memory (dev/test เท่านั้น)
 *
 * ทำไมต้องมี: โหมด memory ไม่มี Supabase จึงไม่มีทางล็อกอินจริง
 * แต่เรายังต้องลองหน้า /admin และรันเทสต์ "ผู้ใช้ทั่วไปโดน 403 / แอดมินเข้าได้" ได้
 * cookie นี้ไม่ได้ให้สิทธิ์อะไรเอง อีเมลยังต้องอยู่ใน ADMIN_EMAILS ถึงจะเข้า /admin ได้
 *
 * ⚠️ ปิดตายบน production และเมื่อมี Supabase — ตอบ 404 เหมือนไม่มี route นี้
 * อีกข้อ: ไม่ได้อยู่ใต้ /api/admin เพราะ route ทั้งหมดในนั้นต้องผ่าน requireAdminApi()
 */

import { NextResponse } from "next/server";
import { DEV_EMAIL_COOKIE, devIdentityAllowed } from "@/lib/admin";

export async function GET(req: Request) {
  if (!devIdentityAllowed()) {
    return NextResponse.json({ error: "ไม่พบหน้านี้" }, { status: 404 });
  }
  const url = new URL(req.url);
  const email = (url.searchParams.get("email") ?? "").trim().toLowerCase();
  const nextRaw = url.searchParams.get("next") ?? "/admin";
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/admin";

  const res = NextResponse.redirect(new URL(next, url.origin));
  if (email) res.cookies.set(DEV_EMAIL_COOKIE, email, { httpOnly: true, sameSite: "lax", path: "/" });
  else res.cookies.delete(DEV_EMAIL_COOKIE);
  return res;
}
