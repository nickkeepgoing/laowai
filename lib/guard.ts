import { NextResponse } from "next/server";
import { hasSupabase } from "./env";
import { hit } from "./rate-limit";
import { aiCallsToday } from "./store";
import { currentUser } from "./supabase/server";

/**
 * ด่านหน้าของ API ที่เสียเงินหรือเขียนฐานข้อมูล — คืน response ถ้าไม่ให้ผ่าน, null ถ้าผ่าน
 *
 * - login: บนเว็บจริงต้องล็อกอิน ไม่งั้นใครก็ยิงไฟล์เสียงเผาโควตา AI ของเราได้
 *   (โหมด memory ไม่มีระบบล็อกอินจริง จึงผ่านได้)
 * - นับต่อบัญชี ถ้าไม่ล็อกอินนับต่อ IP · ทั้งบ้านใช้ wifi เดียวกันจึงไม่แย่งโควตากัน
 */
export async function guard(
  req: Request,
  name: string,
  limit: number,
  windowMs: number,
  { login = false } = {}
): Promise<NextResponse | null> {
  const user = await currentUser();
  if (login && !user && hasSupabase()) {
    return NextResponse.json(
      { error: "หลุดจากระบบแล้ว เข้าสู่ระบบใหม่แล้วกดส่งอีกครั้ง เสียงที่อัดไว้ยังอยู่ในเครื่อง" },
      { status: 401 }
    );
  }
  const who =
    user?.id ??
    // หัวนี้เชื่อได้เมื่อ Cloudflare เป็นคนใส่เท่านั้น บน Vercel ใครก็ส่งมาเองได้ เปลี่ยนเลขทุกครั้ง = ไม่มีวันติดโควตา
    (process.env.VERCEL ? null : req.headers.get("cf-connecting-ip")) ??
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "local";
  if (!hit(`${name}:${who}`, limit, windowMs)) {
    return NextResponse.json({ error: "ส่งถี่เกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });
  }
  return null;
}

/** บ้านที่ขยันที่สุดอัดไม่กี่สิบเรื่องต่อวัน เลขนี้มีไว้หยุดสคริปต์ที่ยิงเผาค่า AI ทั้งคืน */
const AI_PER_DAY = 200;

/** เพดานการเรียก AI ต่อบัญชีต่อวัน — เรียกหลัง guard() ในทุก route ที่ส่งเสียงหรือทั้งบทไปให้ AI */
export async function aiQuota(): Promise<NextResponse | null> {
  if ((await aiCallsToday()) < AI_PER_DAY) return null;
  return NextResponse.json(
    { error: "วันนี้บัญชีนี้ส่งครบจำนวนแล้ว พรุ่งนี้ส่งต่อได้ เสียงที่อัดไว้ยังอยู่ในเครื่อง" },
    { status: 429 }
  );
}

/**
 * ข้อความผิดพลาดที่ให้ผู้ใช้เห็น: เฉพาะประโยคไทยที่เราเขียนเอง
 * รายละเอียดจากฐานข้อมูลหรือผู้ให้บริการบอกโครงสร้างระบบให้คนที่ลองเจาะ จึงอยู่ใน log เท่านั้น
 */
export function say(e: unknown): string {
  const m = e instanceof Error ? e.message : "";
  return /^[ก-๙]/.test(m) ? m.split(/: | \(/)[0] : "ระบบขัดข้อง ลองอีกครั้ง ถ้ายังไม่ได้ให้ติดต่อทีมงาน";
}

/** เสียง 5 นาทีจากมือถือไม่เกิน ~5 MB · เผื่อไฟล์จากแอปอัดเสียง แต่ไม่ให้เต็มหน่วยความจำของเซิร์ฟเวอร์ (128 MB บน Cloudflare) */
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

/** ข้อความบอกปัญหาของไฟล์เสียง หรือ null ถ้าใช้ได้ */
export function audioProblem(f: Blob): string | null {
  if (f.size === 0) return "ไฟล์เสียงว่างเปล่า ลองอัดใหม่อีกครั้ง";
  if (f.size > MAX_AUDIO_BYTES) return "ไฟล์เสียงใหญ่เกิน 10 MB แบ่งเป็นหลายคลิป หรืออัดผ่านเว็บนี้แทน";
  if (f.type && !f.type.startsWith("audio/")) return "ไฟล์นี้ไม่ใช่ไฟล์เสียง";
  return null;
}
