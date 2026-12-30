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
import type { Paragraph } from "@/lib/types";
import { quoteChoices } from "@/lib/book";

export async function PATCH(req: Request) {
  try {
    const { chapterId, paragraphs, approved, title, quoteId } = await req.json();
    if (!chapterId) {
      return NextResponse.json({ error: "ต้องระบุ chapterId" }, { status: 400 });
    }

    const current = await getChapter(String(chapterId));
    if (!current) {
      return NextResponse.json({ error: "ไม่พบบทนี้" }, { status: 404 });
    }

    // กันย่อหน้าไม่มีหลักฐานหลุดเข้ามาตอนแก้ไข
    if (paragraphs) {
      const bad = (paragraphs as { claimIds?: string[] }[]).filter(
        (p) => !p.claimIds || p.claimIds.length === 0
      );
      if (bad.length > 0) {
        return NextResponse.json(
          { error: `มี ${bad.length} ย่อหน้าที่ไม่ได้อ้างอิงเสียงต้นฉบับ` },
          { status: 400 }
        );
      }
    }

    if (quoteId && !quoteChoices(current, await listClips(current.sessionId)).some((c) => c.id === quoteId)) {
      return NextResponse.json({ error: "ใช้คำนี้เปิดบทไม่ได้" }, { status: 400 });
    }

    if (paragraphs) await recordEdits(current.id, current.sessionId, current.paragraphs, paragraphs);

    const chapter = await updateChapter(String(chapterId), {
      ...(paragraphs ? { paragraphs } : {}),
      ...(approved !== undefined ? { approved: Boolean(approved) } : {}),
      ...(title ? { title: String(title) } : {}),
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
    return NextResponse.json({ error: msg }, { status: 500 });
  }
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
  after: { id?: string; text?: string; flags?: string[] }[]
) {
  const changed = after
    .map((p) => ({ next: p, prev: before.find((b) => b.id === p.id) }))
    .filter(({ next, prev }) => prev && typeof next.text === "string" && next.text !== prev.text);
  const resolved = after.filter((p) => {
    const prev = before.find((b) => b.id === p.id);
    return prev && prev.flags.length > 0 && (p.flags?.length ?? 0) === 0;
  });
  if (changed.length === 0 && resolved.length === 0) return;

  const consent = (await getSession(sessionId))?.researchConsent === true;
  for (const { next, prev } of changed) {
    const a = prev!.text;
    const b = String(next.text);
    saveParagraphEdit({
      chapterId,
      paragraphId: prev!.id,
      aiText: consent ? a : null,
      finalText: consent ? b : null,
      editDistance: editDistance(a, b),
      lenDelta: b.length - a.length,
    });
    track("paragraph_edited", {
      sessionId,
      meta: { edit_distance: editDistance(a, b), len_before: a.length, len_after: b.length },
    });
  }
  for (const p of resolved) {
    track("flag_resolved", {
      sessionId,
      meta: { flags: before.find((b) => b.id === p.id)?.flags.length ?? 0 },
    });
  }
}
