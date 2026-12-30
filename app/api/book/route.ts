/**
 * /api/book — เล่มรวมของผู้เล่าหนึ่งท่าน
 *
 * PATCH  { sessionId, title, note, by }  ชื่อเล่ม คำจากครอบครัว และชื่อคนเขียน
 * DELETE { sessionId }                   ยกเลิกทุกลิงก์ของเล่มนี้ (หนังสือยังอยู่ และมีลิงก์ใหม่)
 *
 * ของคนอื่นตอบ 404 เหมือนไม่มีอยู่ ไม่บอกว่ามีแต่ห้ามแตะ
 */

import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { currentUserId, revokeMyBook, updateBook } from "@/lib/store";

const no = (error: string, status = 400) => NextResponse.json({ error }, { status });
const gone = () => no("ไม่พบหนังสือเล่มนี้", 404);
/** ตัดอักขระซ่อน แต่เก็บการขึ้นบรรทัดใหม่ไว้ · บรรทัดเยอะเกินจะล้นหน้ากระดาษ */
const text = (v: unknown, max: number, lines = 1) =>
  String(v ?? "")
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/[\p{Cc}\p{Cf}]/gu, " ").trim())
    .filter((l, i, a) => l || a[i - 1])
    .slice(0, lines)
    .join("\n")
    .trim()
    .slice(0, max);

export async function PATCH(req: Request) {
  try {
    const denied = await guard(req, "book", 60, 10 * 60_000, { login: true });
    if (denied) return denied;
    const b = await req.json().catch(() => ({}));
    const saved = await updateBook(String(b.sessionId ?? ""), { title: text(b.title, 60), note: text(b.note, 480, 10), by: text(b.by, 60) });
    return saved ? NextResponse.json({ ok: true }) : gone();
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  try {
    if (!(await currentUserId())) return no("ต้องเข้าสู่ระบบก่อน", 401);
    const denied = await guard(req, "revoke", 20, 10 * 60_000, { login: true });
    if (denied) return denied;
    const b = await req.json().catch(() => ({}));
    return (await revokeMyBook(String(b.sessionId ?? ""))) ? NextResponse.json({ ok: true }) : gone();
  } catch (e) {
    return fail(e);
  }
}

function fail(e: unknown) {
  console.error("[/api/book]", e instanceof Error ? e.message : e);
  return no("ทำไม่สำเร็จ ลองอีกครั้ง", 500);
}
