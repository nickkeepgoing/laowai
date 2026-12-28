import { NextResponse } from "next/server";
import { hasSupabase } from "./env";
import { hit } from "./rate-limit";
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
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "local";
  if (!hit(`${name}:${who}`, limit, windowMs)) {
    return NextResponse.json({ error: "ส่งถี่เกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });
  }
  return null;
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
