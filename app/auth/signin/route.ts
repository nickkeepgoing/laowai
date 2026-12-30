/**
 * POST /auth/signin — ทุกอย่างของการเข้าสู่ระบบ
 *
 *   form provider=google, next     → พาไป Google
 *   JSON { action, email, password, next }
 *     in      เข้าสู่ระบบ              → { go }
 *     up      สมัคร ต้องกดยืนยันในอีเมล  → { sent }
 *     forgot  ส่งลิงก์ตั้งรหัสผ่าน        → { sent }
 *     set     ตั้งรหัสผ่านใหม่           → { go }   ใช้ได้เฉพาะ 15 นาทีหลังกดลิงก์จากอีเมล
 *
 * ทำฝั่ง server ทั้งหมดโดยตั้งใจ เพื่อไม่ต้องส่ง Supabase key ออกไปอยู่ใน bundle ของเบราว์เซอร์
 *
 * ความปลอดภัย:
 * - สมัครหรือขอรีเซ็ตด้วยอีเมลไหนก็ตอบเหมือนกันหมด คนนอกจึงเช็กไม่ได้ว่าใครมีบัญชี
 * - สิทธิ์แอดมินผูกกับอีเมล ถ้าสมัครได้โดยไม่ต้องยืนยันอีเมล ใครก็สมัครด้วยอีเมลแอดมินได้ จึงไม่รับสมัครเลย
 * - จำกัดครั้งทั้งต่ออีเมลและต่อเครื่อง กันเดารหัสและกันยิงอีเมลใส่คนอื่น
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { currentUser, supabaseServer } from "@/lib/supabase/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";
import { FRESH_COOKIE, NEW_PASSWORD, safeNext } from "@/lib/chrome";
import { AUTH_ERRORS, authErrorCode, loginUrl, weakPassword, type AuthErrorCode } from "@/lib/auth-error";
import { guard } from "@/lib/guard";
import { hit } from "@/lib/rate-limit";

const STATUS: Partial<Record<AuthErrorCode, number>> = { many: 429, wrong: 401, stale: 401, setup: 503, mail: 503 };
const no = (code: AuthErrorCode) => NextResponse.json({ error: AUTH_ERRORS[code] }, { status: STATUS[code] ?? 400 });

/** ฟอร์มจากเว็บอื่นต้องพาคนล็อกอินเข้าบัญชีของคนร้ายไม่ได้ */
function foreign(req: Request): boolean {
  const from = req.headers.get("origin");
  if (!from) return false;
  try {
    return new URL(from).host !== req.headers.get("host");
  } catch {
    return true;
  }
}

/** ปิด "Confirm email" ใน Supabase ไว้หรือเปล่า */
async function confirmOff(): Promise<boolean> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY }, cache: "no-store" }).catch(() => null);
  const off = res?.ok ? (await res.json().catch(() => null))?.mailer_autoconfirm === true : false;
  if (off) console.error('[auth] ปิดรับสมัคร: เปิด "Confirm email" ใน Supabase → Authentication → Sign In / Providers → Email ก่อน');
  return off;
}

export async function POST(req: Request) {
  if (foreign(req)) return no("failed");
  const origin = new URL(req.url).origin;
  const back = (next: string) => `${origin}/auth/callback?next=${encodeURIComponent(next)}`;

  if (!req.headers.get("content-type")?.includes("application/json")) {
    const next = safeNext((await req.formData()).get("next"));
    const client = await supabaseServer();
    if (!client) return NextResponse.redirect(loginUrl(origin, { error: "setup", next }), { status: 303 });
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: back(next), queryParams: { prompt: "select_account" } },
    });
    return NextResponse.redirect(error || !data?.url ? loginUrl(origin, { error: authErrorCode(error), next }) : data.url, { status: 303 });
  }

  const denied = await guard(req, "auth", 40, 15 * 60_000);
  if (denied) return denied;
  const b = await req.json().catch(() => ({}));
  const next = safeNext(b.next);
  const password = typeof b.password === "string" ? b.password : "";
  const user = await currentUser();
  const email = String((b.action === "forgot" && user?.email) || b.email || "").trim().toLowerCase();
  const client = await supabaseServer();
  if (!client) return no("setup");

  if (b.action === "set") {
    const jar = await cookies();
    if (!user || !jar.has(FRESH_COOKIE)) return no("stale");
    if (weakPassword(password, user.email)) return no("weak");
    const { error } = await client.auth.updateUser({ password });
    if (error) return no(authErrorCode(error));
    jar.delete(FRESH_COOKIE);
    // คนที่แอบใช้บัญชีอยู่ในเครื่องอื่นต้องหลุดทันทีที่เจ้าของเปลี่ยนรหัส
    await client.auth.signOut({ scope: "others" });
    return NextResponse.json({ go: next });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return no("email");
  if (!hit(`auth:${b.action}:${email}`, b.action === "in" ? 10 : 4, 15 * 60_000)) return no("many");
  const reset = () => client.auth.resetPasswordForEmail(email, { redirectTo: back(NEW_PASSWORD) });

  if (b.action === "in") {
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (!error) return NextResponse.json({ go: next });
    // รหัสถูกแต่ยังไม่ได้กดยืนยัน ส่งลิงก์ให้ใหม่เลย ไม่ต้องไปหาปุ่ม
    if (!/not.confirmed/i.test(`${error.code} ${error.message}`)) return no(authErrorCode(error));
    const again = await client.auth.resend({ type: "signup", email, options: { emailRedirectTo: back(next) } });
    return again.error ? no(authErrorCode(again.error)) : NextResponse.json({ sent: true });
  }

  if (b.action === "up") {
    if (weakPassword(password, email)) return no("weak");
    if (await confirmOff()) return no("setup");
    const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: back(next) } });
    if (error && !/already/i.test(`${error.code} ${error.message}`)) return no(authErrorCode(error));
    // มีบัญชีอยู่แล้ว (เช่นเคยเข้าด้วย Google) Supabase จะเงียบและไม่ส่งอีเมล เราส่งลิงก์ตั้งรหัสผ่านให้แทน
    if (error || !data.user?.identities?.length) {
      const r = await reset();
      if (r.error) return no(authErrorCode(r.error));
    }
    return NextResponse.json({ sent: true });
  }

  if (b.action === "forgot") {
    const { error } = await reset();
    return error ? no(authErrorCode(error)) : NextResponse.json({ sent: true });
  }
  return no("failed");
}
