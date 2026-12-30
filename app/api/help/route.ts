/**
 * POST /api/help — ผู้ช่วยตอบวิธีใช้เว็บ · body JSON: { q }
 *
 * - AI ตอบเฉพาะคนที่ล็อกอิน (เสียโควตา) คนอื่นได้คำตอบจากคู่มือ
 * - AI เห็นแค่คู่มือกับคำถาม ไม่เห็นข้อมูลครอบครัวใด ๆ จึงไม่มีอะไรให้หลอกถาม
 * - ลิงก์มาจากคู่มือของเราเท่านั้น ไม่ใช้ลิงก์ที่ AI เขียน
 * - ไม่บันทึกคำถาม
 */
import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { findHelp, HELP } from "@/lib/help";
import { answerHelp } from "@/lib/gemini";
import { getContactUrl } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { hasGemini, withTimeout } from "@/lib/env";

export const maxDuration = 20;

export async function POST(req: Request) {
  const denied = await guard(req, "help", 20, 10 * 60_000);
  if (denied) return denied;
  const { q } = await req.json().catch(() => ({}));
  const text = String(q ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  if (!text) return NextResponse.json({ error: "พิมพ์คำถามก่อน" }, { status: 400 });

  // กดจากปุ่มคำถามที่มีอยู่แล้ว ตอบได้เลย ไม่ต้องเสีย AI
  const exact = HELP.find((h) => h.q === text);
  if (!exact && hasGemini() && (await currentUser())) {
    try {
      const r = await withTimeout(answerHelp(text), 12_000, "การตอบ");
      const from = HELP.find((h) => h.id === r.id);
      if (r.answer) return NextResponse.json({ answer: r.answer, link: from?.link ?? (r.id ? undefined : await contact()) });
    } catch (e) {
      console.error("[/api/help]", e instanceof Error ? e.message : e);
    }
  }
  const hit = exact ?? findHelp(text);
  return NextResponse.json(
    hit ? { answer: hit.a, link: hit.link } : { answer: "เรื่องนี้ยังไม่มีในคู่มือ ลองถามอีกแบบ หรือติดต่อทีมงาน", link: await contact() },
  );
}

async function contact() {
  const href = await getContactUrl();
  return href ? { href, label: "ติดต่อทีมงาน" } : undefined;
}
