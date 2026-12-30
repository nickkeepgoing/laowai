/**
 * /api/account — แก้ชื่อและรูปโปรไฟล์ของตัวเอง (POST) · ลบข้อมูลครอบครัวทั้งหมดของตัวเอง (DELETE)
 *
 * ความปลอดภัย:
 * - แก้ได้เฉพาะบัญชีที่ล็อกอินอยู่ (updateMyProfile ไม่รับ id ผู้ใช้จากภายนอก)
 * - ตรวจชนิดรูปจาก byte จริงของไฟล์ (ดู lib/image.ts)
 * - จำกัด 2 MB และจำกัดความถี่ต่อคน
 */

import { NextResponse } from "next/server";
import { AVATAR_MAX_BYTES, deleteMyFamilyData, myProfile, updateMyProfile } from "@/lib/store";
import { say } from "@/lib/guard";
import { hit } from "@/lib/rate-limit";
import { readImage } from "@/lib/image";
import { isSpeaker } from "@/lib/speaker";

export async function GET() {
  const me = await myProfile();
  if (!me) return NextResponse.json({ error: "ต้องเข้าสู่ระบบก่อน" }, { status: 401 });
  return NextResponse.json(me);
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
    const img = await readImage(photo, AVATAR_MAX_BYTES);
    if (typeof img === "string") {
      return NextResponse.json({ error: img }, { status: photo.size > AVATAR_MAX_BYTES ? 413 : 415 });
    }
    input.photo = img;
  }

  try {
    return NextResponse.json(await updateMyProfile(input));
  } catch (e) {
    console.error("[POST /api/account]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: say(e) }, { status: 500 });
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
