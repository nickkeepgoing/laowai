/**
 * POST /api/event — เหตุการณ์ที่เกิดฝั่ง browser เท่านั้น
 *
 * เหตุการณ์ส่วนใหญ่บันทึกจาก API route ที่มันเกิดอยู่แล้ว (ไว้ใจได้กว่า)
 * route นี้มีไว้สำหรับสิ่งที่ server มองไม่เห็น เช่น หลานกดข้ามคำถามไปข้ออื่น
 *
 * ⚠️ route นี้ไม่ต้องล็อกอิน จึงรับเฉพาะชนิดที่อยู่ในรายการ และรับแค่ตัวเลข/รหัสสั้น ๆ
 * อ่านอะไรกลับไม่ได้เลย ถ้ามีคนยิงมั่ว อย่างแย่ที่สุดคือสถิติเพี้ยน ไม่ใช่ข้อมูลรั่ว
 *
 * body JSON: { type: "question_skipped", sessionId, questionId }
 */

import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { track } from "@/lib/store";

const ALLOWED = ["question_skipped"] as const;

export async function POST(req: Request) {
  try {
    const denied = await guard(req, "event", 200, 10 * 60_000);
    if (denied) return denied;
    const body = await req.json();
    const type = String(body.type ?? "");
    if (!ALLOWED.includes(type as (typeof ALLOWED)[number])) {
      return NextResponse.json({ error: "ไม่รู้จักเหตุการณ์นี้" }, { status: 400 });
    }
    const sessionId = /^[\w-]{1,64}$/.test(String(body.sessionId ?? "")) ? String(body.sessionId) : null;
    const questionId = /^[\w-]{1,64}$/.test(String(body.questionId ?? "")) ? String(body.questionId) : null;
    track(type as (typeof ALLOWED)[number], { sessionId, meta: { question_id: questionId } });
    return NextResponse.json({ ok: true });
  } catch {
    // บันทึกไม่ได้ก็ไม่เป็นไร ห้ามทำให้หน้าสัมภาษณ์เห็น error
    return NextResponse.json({ ok: false });
  }
}
