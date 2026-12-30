/**
 * PATCH /api/chapter — ครอบครัวแก้ข้อความและกดยืนยัน
 *
 * ⚠️ การยืนยันโดยมนุษย์เป็นขั้นบังคับ AI ไม่มีสิทธิ์พิมพ์อะไรเองทั้งสิ้น
 * หนังสือจะสร้างได้ก็ต่อเมื่อ approved = true เท่านั้น
 *
 * body JSON: { chapterId, paragraphs?, approved?, title?, quoteId? }
 * quoteId = ถ้อยคำที่ยกไปหน้าเปิดบท ต้องเป็นคำที่ตรวจแล้วและบทนี้ใช้จริง
 * คืน: { chapter }
 */

import { NextResponse } from "next/server";
import { getChapter, getSession, listClips, saveParagraphEdit, track, updateChapter } from "@/lib/store";
import { editDistance } from "@/lib/analytics";
import { guard, say } from "@/lib/guard";
import { cleanTitle } from "@/lib/journey";
import type { Paragraph } from "@/lib/types";
import { quoteChoices } from "@/lib/book";

/** ย่อหน้าจริงยาวไม่กี่ร้อยตัวอักษร · เพดานนี้กันการยิงข้อความก้อนใหญ่มาเผาเวลาเซิร์ฟเวอร์ตอนเทียบก่อน/หลัง */
const MAX_TEXT = 4000;

export async function PATCH(req: Request) {
  try {
    const denied = await guard(req, "chapter", 120, 10 * 60_000, { login: true });
    if (denied) return denied;
    const { chapterId, paragraphs: sent, approved, title, quoteId } = await req.json();
    if (!chapterId) {
      return NextResponse.json({ error: "ต้องระบุ chapterId" }, { status: 400 });
    }

    const current = await getChapter(String(chapterId));
    if (!current) {
      return NextResponse.json({ error: "ไม่พบบทนี้" }, { status: 404 });
    }

    const paragraphs = sent ? edited(current.paragraphs, sent) : null;
    if (typeof paragraphs === "string") return NextResponse.json({ error: paragraphs }, { status: 400 });

    if (quoteId && !quoteChoices(current, await listClips(current.sessionId)).some((c) => c.id === quoteId)) {
      return NextResponse.json({ error: "ใช้คำนี้เปิดบทไม่ได้" }, { status: 400 });
    }

    if (paragraphs) await recordEdits(current.id, current.sessionId, current.paragraphs, paragraphs);

    const chapter = await updateChapter(String(chapterId), {
      ...(paragraphs ? { paragraphs } : {}),
      ...(approved !== undefined ? { approved: Boolean(approved) } : {}),
      ...(title ? { title: cleanTitle(title) } : {}),
      ...(quoteId ? { quoteId: String(quoteId) } : {}),
    });

    if (approved === true && !current.approved) {
      track("chapter_approved", {
        sessionId: current.sessionId,
        meta: { paragraphs: (chapter ?? current).paragraphs.length },
      });
    }

    return NextResponse.json({ chapter });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "เกิดข้อผิดพลาดที่ไม่รู้จัก";
    console.error("[/api/chapter]", msg);
    return NextResponse.json({ error: say(e) }, { status: 500 });
  }
}

/**
 * ย่อหน้าที่ส่งมา → ย่อหน้าที่บันทึก · คืนข้อความถ้ารับไม่ได้
 *
 * หน้าตรวจทำได้แค่สามอย่าง: แก้คำ ปลดธง และเอาย่อหน้าออก จึงรับแค่นั้น
 * ย่อหน้าอ้างเสียงช่วงไหน (claimIds) ยึดของเดิมเสมอ ไม่งั้นส่งมาเองได้ว่าคำที่พิมพ์ใหม่ "มีเสียงท่านรองรับ"
 */
function edited(current: Paragraph[], sent: unknown): Paragraph[] | string {
  if (!Array.isArray(sent)) return "ข้อมูลไม่ถูกต้อง";
  const left = new Map(current.map((p) => [p.id, p]));
  const out: Paragraph[] = [];
  for (const p of sent) {
    const was = left.get(p?.id);
    if (!was || !p.claimIds?.length) return "มีย่อหน้าที่ไม่ได้อ้างอิงเสียงต้นฉบับ โหลดหน้านี้ใหม่แล้วลองอีกครั้ง";
    left.delete(was.id);
    if (typeof p.text !== "string" || !p.text.trim()) return "ย่อหน้าว่างเปล่า";
    if (p.text.length > MAX_TEXT) return `ย่อหน้ายาวเกิน ${MAX_TEXT.toLocaleString("th-TH")} ตัวอักษร`;
    out.push({ ...was, text: p.text, flags: Array.isArray(p.flags) && p.flags.length === 0 ? [] : was.flags });
  }
  return out;
}

/**
 * เทียบย่อหน้าก่อน/หลัง แล้วบันทึกว่าครอบครัวแก้อะไร
 *
 * นี่คือสัญญาณที่ดีที่สุดว่า prompt เรียบเรียงพลาดตรงไหน
 * แต่ข้อความเก็บเฉพาะ session ที่ยอมให้วิจัย ที่เหลือเก็บแค่ "แก้ไปกี่ตัวอักษร"
 */
async function recordEdits(
  chapterId: string,
  sessionId: string,
  before: Paragraph[],
  after: Paragraph[]
) {
  const changed = after
    .map((p) => ({ next: p, prev: before.find((b) => b.id === p.id) }))
    .filter(({ next, prev }) => prev && next.text !== prev.text);
  const resolved = after.filter((p) => {
    const prev = before.find((b) => b.id === p.id);
    return prev && prev.flags.length > 0 && p.flags.length === 0;
  });
  if (changed.length === 0 && resolved.length === 0) return;

  const consent = (await getSession(sessionId))?.researchConsent === true;
  for (const { next, prev } of changed) {
    const a = prev!.text;
    const b = next.text;
    const distance = editDistance(a, b);
    saveParagraphEdit({
      chapterId,
      paragraphId: prev!.id,
      aiText: consent ? a : null,
      finalText: consent ? b : null,
      editDistance: distance,
      lenDelta: b.length - a.length,
    });
    track("paragraph_edited", {
      sessionId,
      meta: { edit_distance: distance, len_before: a.length, len_after: b.length },
    });
  }
  for (const p of resolved) {
    track("flag_resolved", {
      sessionId,
      meta: { flags: before.find((b) => b.id === p.id)?.flags.length ?? 0 },
    });
  }
}
