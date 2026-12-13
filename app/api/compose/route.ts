/**
 * POST /api/compose
 *
 * รวม claim ที่ verified แล้วของทั้งหัวข้อ → เรียบเรียงเป็นบทหนังสือ
 *
 * body JSON: { sessionId, title, elderName? }
 * คืน: { chapter, verifiedParagraphs, totalParagraphs, claimsUsed, mode }
 *
 * verifiedParagraphs/totalParagraphs คือตัวเลขที่เอาไปพูดบนเวที
 * ควรเป็น x/x เสมอ เพราะย่อหน้าที่ไม่มีหลักฐานถูกตัดทิ้งก่อนบันทึก
 */

import { NextResponse } from "next/server";
import { composeChapter } from "@/lib/gemini";
import { listClips, saveChapter, track } from "@/lib/store";
import { errorCode } from "@/lib/analytics";
import type { AiMeta } from "@/lib/gemini";
import { indexClaims, verifyChapter, verifyParagraph } from "@/lib/verify";
import { GEMINI_MODEL, hasGemini, runtimeMode, TimeoutError, withTimeout } from "@/lib/env";

export const maxDuration = 60;

export async function POST(req: Request) {
  const started = Date.now();
  let sid: string | null = null;
  try {
    const { sessionId, title, elderName } = await req.json();
    sid = sessionId ? String(sessionId) : null;
    if (!sessionId || !title) {
      return NextResponse.json({ error: "ต้องระบุ sessionId และ title" }, { status: 400 });
    }

    const clips = await listClips(String(sessionId));
    if (clips.length === 0) {
      return NextResponse.json(
        { error: "ยังไม่มีคลิปในหัวข้อนี้ กรุณาอัดเสียงก่อน" },
        { status: 400 }
      );
    }

    // เอาเฉพาะ claim ที่ผ่านการตรวจเท่านั้นเข้าสู่ขั้นเรียบเรียง
    const claims = clips.flatMap((c) => c.claims).filter((c) => c.verified);
    if (claims.length === 0) {
      return NextResponse.json(
        { error: "ไม่มีข้อมูลที่ตรวจสอบได้จากเสียงที่อัดไว้" },
        { status: 400 }
      );
    }

    let meta: AiMeta | null = null;
    const drafted = await withTimeout(
      composeChapter(String(title), String(elderName ?? "ท่าน"), claims, (m) => (meta = m)),
      45_000,
      "การเรียบเรียงบท"
    );

    // ด่านสุดท้าย: ย่อหน้าที่อ้าง claim ที่ตรวจไม่ผ่าน หรือไม่อ้างอะไรเลย → ตัดทิ้ง
    const byId = indexClaims(claims);
    const paragraphs = drafted.filter((p) => verifyParagraph(p, byId));

    const chapter = await saveChapter({
      sessionId: String(sessionId),
      title: String(title),
      paragraphs,
      approved: false,
    });

    const r = verifyChapter(paragraphs, claims);
    const m = meta as AiMeta | null;
    track("compose_ok", {
      sessionId: sid,
      meta: {
        latency_ms: Date.now() - started,
        model: m?.model ?? null,
        prompt_tokens: m?.promptTokens ?? null,
        output_tokens: m?.outputTokens ?? null,
        claims_used: claims.length,
        paragraphs_drafted: drafted.length,
        paragraphs_kept: paragraphs.length,
        flagged_sentences: paragraphs.reduce((n, p) => n + p.flags.length, 0),
      },
    });
    return NextResponse.json({
      chapter,
      verifiedParagraphs: r.verified,
      totalParagraphs: r.total,
      droppedParagraphs: drafted.length - paragraphs.length,
      claimsUsed: claims.length,
      mode: runtimeMode(),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "เกิดข้อผิดพลาดที่ไม่รู้จัก";
    console.error("[/api/compose]", msg);
    track("compose_fail", {
      sessionId: sid,
      meta: {
        latency_ms: Date.now() - started,
        error_code: errorCode(e),
        model: hasGemini() ? GEMINI_MODEL : "mock",
      },
    });
    if (e instanceof TimeoutError) {
      return NextResponse.json(
        { error: msg + " — บทนี้มีข้อมูลมาก ลองลบคลิปที่ไม่ต้องการออกบ้างแล้วกดเรียบเรียงใหม่" },
        { status: 504 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
