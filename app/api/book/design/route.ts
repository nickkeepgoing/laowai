/**
 * PUT /api/book/design — บันทึกเล่มที่ครอบครัวจัดเอง
 *
 * { sessionId, rev, design }   design = null คือกลับไปให้ระบบจัดให้
 * คืน { rev } · 409 = มีอีกเครื่องแก้ไปแล้ว ไม่เขียนทับ
 *
 * โครงหน้าถูกตรวจทุกฟิลด์ใน lib/design.ts และไม่มีช่องให้ใส่ลิงก์หรือ HTML
 * รูปและย่อหน้าอ้างด้วยรหัส ตอนแสดงผลหาเฉพาะในเล่มของท่านคนนั้น ใส่รหัสของบ้านอื่นมาก็ไม่มีอะไรขึ้น
 */

import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { cleanDesign, MAX_DESIGN_BYTES } from "@/lib/design";
import { saveDesign } from "@/lib/store";

const no = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function PUT(req: Request) {
  try {
    const denied = await guard(req, "design", 600, 10 * 60_000, { login: true });
    if (denied) return denied;
    const raw = await req.text();
    if (raw.length > MAX_DESIGN_BYTES * 1.5) return no("เล่มนี้ใหญ่เกินไป ลองลดจำนวนหน้าลง", 413);
    let b: { sessionId?: unknown; rev?: unknown; design?: unknown };
    try {
      b = JSON.parse(raw) ?? {};
    } catch {
      return no("ข้อมูลไม่ครบ ลองใหม่อีกครั้ง");
    }
    const design = b.design === null ? null : cleanDesign(b.design);
    if (b.design !== null && !design) return no("บันทึกหน้านี้ไม่ได้ ลองลดจำนวนชิ้นในหน้าลง");
    if (design && JSON.stringify(design).length > MAX_DESIGN_BYTES) return no("เล่มนี้ใหญ่เกินไป ลองลดจำนวนหน้าลง", 413);
    const rev = Number.isInteger(b.rev) && Number(b.rev) >= 0 ? Number(b.rev) : 0;
    const saved = await saveDesign(String(b.sessionId ?? ""), design, rev);
    if (saved === null) return no("ไม่พบหนังสือเล่มนี้", 404);
    if (saved === "conflict") return no("เล่มนี้ถูกแก้จากอีกเครื่องแล้ว โหลดหน้านี้ใหม่เพื่อทำต่อ", 409);
    return NextResponse.json({ rev: saved });
  } catch (e) {
    console.error("[/api/book/design]", e instanceof Error ? e.message : e);
    return no("บันทึกไม่สำเร็จ ลองอีกครั้ง", 500);
  }
}
