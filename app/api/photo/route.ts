/**
 * /api/photo — รูปครอบครัวในหนังสือ
 *
 * POST   multipart: sessionId, photo, w, h, caption?, clipId?, claimId?, free?
 *        ไม่มี clipId = รูปหน้าปก · free=1 = รูปที่ใส่เพิ่มในหน้าจัดเล่ม
 * PATCH  { id, caption }
 * DELETE { id }
 *
 * ความปลอดภัย: เก็บในถังปิด · ดูชนิดจาก byte จริง ไม่รับ SVG · ใส่ได้เฉพาะเรื่องของตัวเอง (ตรวจใน lib/store.ts)
 * เบราว์เซอร์ย่อและวาดรูปใหม่ก่อนส่ง (lib/shrink.ts) พิกัด GPS ที่ฝังมากับรูปจากมือถือจึงไม่ติดมาด้วย
 */

import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { readImage } from "@/lib/image";
import { addPhoto, captionPhoto, deletePhoto } from "@/lib/store";

/** Vercel รับ body ได้ 4.5 MB */
const MAX_BYTES = 4 * 1024 * 1024;

const no = (error: string, status = 400) => NextResponse.json({ error }, { status });
const allow = (req: Request) => guard(req, "photo", 120, 10 * 60_000, { login: true });
const clean = (v: unknown) => String(v ?? "").replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 140);
/** ขนาดใช้จัดหน้าเท่านั้น ค่าเพี้ยนต้องไม่ทำให้หน้าหนังสือพัง */
const side = (v: unknown) => Math.min(8000, Math.max(1, Math.round(Number(v)) || 1));

export async function POST(req: Request) {
  try {
    const denied = await allow(req);
    if (denied) return denied;
    const f = await req.formData();
    const file = f.get("photo");
    if (!(file instanceof Blob) || file.size === 0) return no("ยังไม่ได้เลือกรูป");
    const image = await readImage(file, MAX_BYTES);
    if (typeof image === "string") return no(image, file.size > MAX_BYTES ? 413 : 415);
    const clipId = f.get("clipId") ? String(f.get("clipId")) : null;
    const made = await addPhoto({
      sessionId: String(f.get("sessionId") ?? ""),
      clipId,
      claimId: clipId ? String(f.get("claimId") ?? "") : f.get("free") ? "free" : null,
      caption: clean(f.get("caption")),
      w: side(f.get("w")),
      h: side(f.get("h")),
      image,
    });
    return typeof made === "string" ? no(made, 404) : NextResponse.json({ photo: made });
  } catch (e) {
    return fail(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const denied = await allow(req);
    if (denied) return denied;
    const b = await req.json().catch(() => ({}));
    return (await captionPhoto(String(b.id ?? ""), clean(b.caption))) ? NextResponse.json({ ok: true }) : no("ไม่พบรูปนี้", 404);
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const denied = await allow(req);
    if (denied) return denied;
    const b = await req.json().catch(() => ({}));
    return (await deletePhoto(String(b.id ?? ""))) ? NextResponse.json({ ok: true }) : no("ไม่พบรูปนี้", 404);
  } catch (e) {
    return fail(e);
  }
}

function fail(e: unknown) {
  console.error("[/api/photo]", e instanceof Error ? e.message : e);
  return no("ทำไม่สำเร็จ ลองอีกครั้ง", 500);
}
