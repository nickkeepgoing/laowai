/**
 * POST /api/feedback — กล่อง "อยากให้ปรับปรุงอะไร"
 *
 * body JSON: { rating?: 1–5, text?, page, sessionId? }
 * ต้องมีอย่างน้อยหนึ่งอย่างระหว่างคะแนนกับข้อความ ไม่งั้นไม่มีอะไรให้ทีมอ่าน
 */

import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { saveFeedback } from "@/lib/store";

const PAGES = ["library", "review"];

export async function POST(req: Request) {
  try {
    const denied = await guard(req, "feedback", 20, 10 * 60_000);
    if (denied) return denied;
    const body = await req.json();
    const n = Number(body.rating);
    const rating = Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
    const text = String(body.text ?? "").trim().slice(0, 1000);
    const page = PAGES.includes(String(body.page)) ? String(body.page) : "other";
    const sessionId = /^[\w-]{1,64}$/.test(String(body.sessionId ?? "")) ? String(body.sessionId) : null;

    if (!rating && !text) {
      return NextResponse.json({ error: "เลือกคะแนนหรือพิมพ์ข้อความก่อนส่ง" }, { status: 400 });
    }
    await saveFeedback({ rating, text, page, sessionId });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[/api/feedback]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "ส่งไม่สำเร็จ ลองอีกครั้ง" }, { status: 500 });
  }
}
