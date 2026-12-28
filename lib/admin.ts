/**
 * ด่านตรวจสิทธิ์ของ /admin — ต้องเรียกที่หัวของทุกหน้าและทุก route ใต้ /api/admin
 *
 * ทำไมไม่พอแค่ซ่อนปุ่ม: หน้าแอดมินเห็นข้อมูลของทุกครอบครัว
 * ถ้าตรวจแค่ฝั่ง UI ใครรู้ URL ก็ยิงตรงเข้ามาได้ การตรวจต้องอยู่ฝั่ง server เสมอ
 *
 * ทำไมไม่ตรวจที่ layout ที่เดียว: ตอนกดเปลี่ยนหน้าภายใน /admin
 * Next.js อาจไม่รัน layout ซ้ำ แต่รันหน้าใหม่ทุกครั้ง ด่านจึงต้องอยู่ที่ตัวหน้า
 */

import { cache } from "react";
import { cookies } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { ADMIN_EMAILS, hasSupabase } from "./env";
import { DEV_EMAIL_COOKIE, currentUser } from "./supabase/server";
import { teamRole } from "./store";

/**
 * หลักฐานว่าผ่านด่านแล้ว — สร้างได้จากไฟล์นี้เท่านั้น
 *
 * ฟังก์ชันแอดมินใน lib/store.ts รับค่านี้เป็นอาร์กิวเมนต์แรก
 * ถ้าใครลืมเรียก requireAdmin() ก่อน โค้ดจะ compile ไม่ผ่าน แทนที่จะรั่วเงียบ ๆ
 */
declare const adminBrand: unique symbol;
export type Admin = {
  email: string;
  userId: string;
  /** เจ้าของ — เพิ่ม/เอาออก/เปลี่ยนสิทธิ์คนในทีมได้ (ADMIN_EMAILS หรือ role = owner ในตาราง) */
  owner: boolean;
  readonly [adminBrand]: true;
};

/** cookie ระบุตัวตนสำหรับโหมด memory เท่านั้น (ไม่มี Supabase ให้ล็อกอินจริง) */
export { DEV_EMAIL_COOKIE };

/**
 * โหมด memory เปิดให้ใช้ /admin ได้เฉพาะตอน dev/test
 * บน production ถ้า Supabase หลุด ห้ามเปิดประตูหลังด้วย cookie ที่ใครก็ตั้งเองได้
 */
export const devIdentityAllowed = () =>
  !hasSupabase() && process.env.NODE_ENV !== "production";

type Check =
  | { kind: "ok"; admin: Admin }
  | { kind: "anon" }
  | { kind: "forbidden" };

// cache: หน้าเดียวเรียกตรวจหลายจุด (เมนูบน layout + ตัวหน้า) ถามฐานข้อมูลครั้งเดียวพอ
const check = cache(async (): Promise<Check> => {
  let email: string | null = null;
  let userId = "";

  if (hasSupabase()) {
    const user = await currentUser();
    if (!user) return { kind: "anon" };
    email = user.email?.toLowerCase() ?? null;
    userId = user.id;
  } else {
    if (!devIdentityAllowed()) return { kind: "forbidden" };
    email = (await cookies()).get(DEV_EMAIL_COOKIE)?.value?.toLowerCase() ?? null;
    if (!email) return { kind: "anon" };
    userId = `dev:${email}`;
  }

  if (!email) return { kind: "forbidden" };
  // เจ้าของมาจาก env (กู้คืนได้เสมอแม้ฐานข้อมูลพัง) · ทีมงานที่ถูกเชิญมาจากตาราง admin_members
  // เจ้าของ = อยู่ใน ADMIN_EMAILS (ทางสำรองตอนตั้งระบบครั้งแรก) หรือถูกตั้งเป็นเจ้าของจากหน้าทีมงาน
  const role = ADMIN_EMAILS.includes(email) ? "owner" : await teamRole(email);
  if (!role) return { kind: "forbidden" };
  const owner = role === "owner";
  return { kind: "ok", admin: { email, userId, owner } as Admin };
});

/** ใช้ในหน้า /admin — ไม่ล็อกอิน → ไปหน้า login, ไม่ใช่ทีมงาน → หน้า 403 */
export async function requireAdmin(nextPath = "/admin"): Promise<Admin> {
  const r = await check();
  if (r.kind === "anon") redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (r.kind === "forbidden") forbidden();
  return r.admin;
}

/**
 * ใช้ใน /api/admin/* — คืน Admin หรือ Response ที่ต้องส่งกลับทันที
 *   const a = await requireAdminApi(); if (a instanceof Response) return a;
 */
export async function requireAdminApi(): Promise<Admin | NextResponse> {
  const r = await check();
  if (r.kind === "anon") {
    return NextResponse.json({ error: "ต้องเข้าสู่ระบบก่อน" }, { status: 401 });
  }
  if (r.kind === "forbidden") {
    return NextResponse.json({ error: "บัญชีนี้ไม่มีสิทธิ์ดูแลระบบ" }, { status: 403 });
  }
  return r.admin;
}

/** ใช้ตัดสินว่าจะโชว์ลิงก์/เมนู "ดูแลระบบ" ไหม — เป็นแค่ความสะดวก ไม่ใช่ด่านป้องกัน */
export async function isAdmin(): Promise<boolean> {
  return (await check()).kind === "ok";
}

/** ทีมงานที่ล็อกอินอยู่ หรือ null — ใช้ใน layout เพื่อแสดงเมนู ห้ามใช้แทน requireAdmin() */
export async function currentAdmin(): Promise<Admin | null> {
  const r = await check();
  return r.kind === "ok" ? r.admin : null;
}
