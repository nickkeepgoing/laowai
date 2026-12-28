/**
 * /api/account — แก้ชื่อและรูปโปรไฟล์ของตัวเอง (POST) · ลบข้อมูลครอบครัวทั้งหมดของตัวเอง (DELETE)
 *
 * ความปลอดภัย:
 * - แก้ได้เฉพาะบัญชีที่ล็อกอินอยู่ (updateMyProfile ไม่รับ id ผู้ใช้จากภายนอก)
 * - ตรวจชนิดรูปจาก byte แรกของไฟล์ ไม่เชื่อ Content-Type หรือนามสกุลที่ browser ส่งมา
 * - ไม่รับ SVG เพราะ SVG มี <script> ได้ ถ้าเปิดไฟล์ตรง ๆ จะกลายเป็น XSS บนโดเมน storage
 * - จำกัด 2 MB และจำกัดความถี่ต่อคน
 */

import { NextResponse } from "next/server";
import { AVATAR_MAX_BYTES, deleteMyFamilyData, myProfile, updateMyProfile } from "@/lib/store";
import { hit } from "@/lib/rate-limit";
import { isSpeaker } from "@/lib/speaker";

export async function GET() {
  const me = await myProfile();
  if (!me) return NextResponse.json({ error: "ต้องเข้าสู่ระบบก่อน" }, { status: 401 });
  return NextResponse.json(me);
}

/** ดูจาก magic bytes ว่าเป็นรูปจริงชนิดไหน — คืน null ถ้าไม่ใช่ PNG/JPEG/WebP */
function sniffImage(b: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (
    b.length > 12 &&
    String.fromCharCode(...b.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...b.slice(8, 12)) === "WEBP"
  )
    return "image/webp";
  return null;
}

/** ตัดอักขระควบคุม/ช่องว่างซ้อน — ชื่อนี้ไปโผล่ในเมนูและหน้าทีมงาน */
function cleanName(v: string): string {
  return v.replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, "").replace(/\s+/g, " ").trim();
}

export async function POST(req: Request) {
  const me = await myProfile();
  if (!me) return NextResponse.json({ error: "ต้องเข้าสู่ระบบก่อน" }, { status: 401 });
  if (!hit(`account:${me.email}`, 20, 10 * 60_000)) {
    return NextResponse.json({ error: "แก้บ่อยเกินไป ลองใหม่อีกสักครู่" }, { status: 429 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const input: Parameters<typeof updateMyProfile>[0] = {};

  const rawName = form.get("name");
  if (typeof rawName === "string") {
    const name = cleanName(rawName);
    if (name.length < 1 || name.length > 60) {
      return NextResponse.json({ error: "ชื่อต้องยาว 1–60 ตัวอักษร" }, { status: 400 });
    }
    input.name = name;
  }

  const speaker = form.get("speaker");
  if (speaker !== null) {
    if (!isSpeaker(speaker)) return NextResponse.json({ error: "คำแทนตัวไม่ถูกต้อง" }, { status: 400 });
    input.speaker = speaker;
  }

  if (form.get("removePhoto") === "1") input.removePhoto = true;

  const photo = form.get("photo");
  if (photo instanceof File && photo.size > 0) {
    if (photo.size > AVATAR_MAX_BYTES) {
      return NextResponse.json({ error: "รูปใหญ่เกิน 2 MB" }, { status: 413 });
    }
    const bytes = new Uint8Array(await photo.arrayBuffer());
    const type = sniffImage(bytes);
    if (!type) {
      return NextResponse.json({ error: "รองรับเฉพาะรูป JPG, PNG หรือ WebP" }, { status: 415 });
    }
    input.photo = { bytes, type };
  }

  try {
    return NextResponse.json(await updateMyProfile(input));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

/**
 * ลบผู้เล่า เสียง และหนังสือทั้งหมดของบัญชีนี้
 * ต้องส่ง confirm มาด้วย กันสคริปต์หรือการกดซ้ำที่ไม่ตั้งใจยิงมาเปล่า ๆ
 * DELETE + JSON ยิงข้ามเว็บไม่ได้ (browser ต้องถาม CORS ก่อน และเราไม่เปิดให้)
 */
export async function DELETE(req: Request) {
  const me = await myProfile();
  if (!me) return NextResponse.json({ error: "ต้องเข้าสู่ระบบก่อน" }, { status: 401 });
  if (!hit(`account-delete:${me.email}`, 5, 10 * 60_000)) {
    return NextResponse.json({ error: "ลองบ่อยเกินไป รออีกสักครู่" }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== "ลบทั้งหมด") {
    return NextResponse.json({ error: "ต้องยืนยันการลบก่อน" }, { status: 400 });
  }
  try {
    return NextResponse.json({ sessionIds: await deleteMyFamilyData() });
  } catch (e) {
    console.error("[DELETE /api/account]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "ลบไม่ครบ กดลบอีกครั้งเพื่อทำต่อ ถ้ายังไม่ได้ติดต่อทีมงาน" }, { status: 500 });
  }
}
