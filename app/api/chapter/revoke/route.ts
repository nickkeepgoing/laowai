/**
 * POST /api/chapter/revoke — ครอบครัวยกเลิกลิงก์หนังสือของตัวเอง
 *
 * body JSON: { chapterId }
 * ลิงก์และ QR เดิมใช้ไม่ได้ทันที หนังสือยังอยู่และมีลิงก์ใหม่
 * ของคนอื่นตอบ 404 เหมือนไม่มีอยู่ ไม่บอกว่ามีแต่ห้ามแตะ
 */

import { NextResponse } from "next/server";
import { currentUserId, revokeMyShareLink } from "@/lib/store";
import { hit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const uid = await currentUserId();
  if (!uid)
    return NextResponse.json({ error: "ต้องเข้าสู่ระบบก่อน" }, { status: 401 });
  if (!hit(`revoke:${uid}`, 20, 10 * 60_000)) {
    return NextResponse.json(
      { error: "ลองบ่อยเกินไป รออีกสักครู่" },
      { status: 429 },
    );
  }
  const body = await req.json().catch(() => ({}));
  try {
    if (!(await revokeMyShareLink(String(body?.chapterId ?? "")))) {
      return NextResponse.json({ error: "ไม่พบหนังสือเล่มนี้" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[/api/chapter/revoke]", e instanceof Error ? e.message : e);
    return NextResponse.json(
      { error: "ยกเลิกลิงก์ไม่สำเร็จ ลองอีกครั้ง" },
      { status: 500 },
    );
  }
}
