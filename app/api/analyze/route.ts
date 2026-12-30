/**
 * POST /api/analyze
 *
 * รับไฟล์เสียง 1 คลิป แล้วคืน Clip ที่ claim ทุกอันผ่านการตรวจด้วยโค้ดแล้ว
 *
 * body: multipart/form-data
 *   audio       File     ไฟล์เสียง (webm/mp4/wav)
 *   question    string   คำถามที่หลานถามก่อนกดอัด
 *   sessionId   string
 *   durationMs  string   ความยาวคลิป (วัดจากฝั่ง browser)
 *   questionSource  bank|ai_suggested|custom  (ใช้ทำสถิติเท่านั้น)
 *   questionId      id จาก question_bank เมื่อมาจากชุดคำถาม
 *   topic           ชื่อเรื่องที่คุยอยู่ ตั้งเองได้
 *
 * คืน: { clip, droppedClaims, mode }
 *   droppedClaims = จำนวน claim ที่ AI สร้างมาแต่ตรวจไม่ผ่าน → เอาไปโชว์บน UI ได้เลย
 */

import { NextResponse } from "next/server";
import { analyzeAudio, knownFrom } from "@/lib/gemini";
import { getSession, listClips, putAudio, saveClip, track } from "@/lib/store";
import { cleanTitle } from "@/lib/journey";
import { errorCode } from "@/lib/analytics";
import { aiQuota, audioProblem, guard, say } from "@/lib/guard";
import { keepVerified } from "@/lib/verify";
import { GEMINI_MODEL, hasGemini, runtimeMode, TimeoutError, withTimeout } from "@/lib/env";

export const maxDuration = 60; // เสียง 3 นาทีใช้เวลาประมวลผลสักพัก

export async function POST(req: Request) {
  const started = Date.now();
  let sessionId = "";
  let audioS = 0;
  try {
    const denied = (await guard(req, "analyze", 30, 10 * 60_000, { login: true })) ?? (await aiQuota());
    if (denied) return denied;
    const form = await req.formData();
    const audio = form.get("audio");
    const question = String(form.get("question") ?? "").trim().slice(0, 500);
    sessionId = String(form.get("sessionId") ?? "").trim();
    const durationMs = Math.max(0, Number(form.get("durationMs")) || 0);
    audioS = Math.round(durationMs / 1000);
    const SOURCES = ["bank", "ai_suggested", "custom"];
    const rawSource = String(form.get("questionSource") ?? "");
    const source = SOURCES.includes(rawSource) ? rawSource : "custom";
    // เก็บ id เฉพาะคำถามจากชุด ข้อความคำถามที่หลานพิมพ์เองไม่เก็บ เพราะอาจมีชื่อคน
    const questionId = source === "bank" ? String(form.get("questionId") ?? "").slice(0, 64) || null : null;

    if (!(audio instanceof Blob)) {
      return NextResponse.json({ error: "ไม่พบไฟล์เสียง" }, { status: 400 });
    }
    const bad = audioProblem(audio);
    if (bad) return NextResponse.json({ error: bad }, { status: 400 });
    if (!question) {
      return NextResponse.json({ error: "ต้องระบุคำถาม" }, { status: 400 });
    }
    if (!sessionId) {
      return NextResponse.json({ error: "ต้องระบุ sessionId" }, { status: 400 });
    }
    // ตรวจสิทธิ์ก่อนอัปโหลดและก่อนเรียก AI — ไม่งั้นคนอื่นยิงไฟล์เข้าถังเสียงและเผาโควตา AI ได้ฟรี
    if (!(await getSession(sessionId))) {
      return NextResponse.json({ error: "ไม่พบ session นี้" }, { status: 404 });
    }
    // จำกัดความยาวเพื่อคุมเวลาประมวลผลและขนาดไฟล์ (ตามที่เขียนไว้ใน proposal)
    if (durationMs > 5 * 60_000) {
      return NextResponse.json(
        { error: "คลิปยาวเกิน 5 นาที กรุณาแบ่งเป็นหลายคำถาม" },
        { status: 400 }
      );
    }

    track("clip_submitted", { sessionId, meta: { audio_s: audioS } });
    track("question_asked", { sessionId, meta: { source, question_id: questionId } });

    // ตัดจบเองที่ 45 วินาที ก่อนที่ Vercel จะตัดแล้วตอบเป็น HTML แทน JSON
    const result = await withTimeout(
      analyzeAudio(audio, question, durationMs, knownFrom(await listClips(sessionId))),
      45_000,
      "การถอดเสียง"
    );

    /**
     * ⚠️ ทำให้ claim id ไม่ซ้ำกันข้ามคลิป
     *
     * Gemini คืน id เป็น c1, c2, ... ซึ่งซ้ำกันทุกคลิป
     * แต่ /api/compose เอา claim จาก "ทุกคลิปในหัวข้อ" มารวมกัน
     * ถ้าไม่เติม prefix จะเกิดสองเรื่องนี้:
     *   - ย่อหน้าผูกกับ claim ผิดคลิป (หลักฐานเพี้ยน)
     *   - กด "ปุ่มลืม" คลิปหนึ่ง แล้วย่อหน้าของอีกคลิปหายไปด้วย
     * เจอบั๊กนี้ตอนเทสต์จริง: ลบคลิป 2 แล้วย่อหน้าของคลิป 1 หายไป 5 ย่อหน้า
     */
    const nonce = Math.random().toString(36).slice(2, 8);
    const scoped = result.claims.map((c, i) => ({ ...c, id: `${nonce}-c${i + 1}` }));

    // claim ที่ตรวจไม่ผ่านถูกคัดทิ้งตรงนี้ ไม่ให้ไหลเข้าขั้นเรียบเรียง
    const { kept, dropped } = keepVerified(scoped);

    // เก็บไฟล์หลัง AI ถอดเสียงสำเร็จแล้วเท่านั้น — เก็บก่อนแล้ว AI ล้ม ไฟล์จะค้างในถังโดยไม่มีแถวไหนชี้ถึง
    // ครอบครัวกด "ลบทั้งหมด" ก็ลบไม่เจอ (เสียงต้นฉบับยังอยู่ในเครื่องของหลานจนกว่าจะส่งสำเร็จ)
    const clip = await saveClip({
      sessionId,
      question,
      audioUrl: await putAudio(audio, "clip.webm"),
      durationMs,
      transcript: result.transcript,
      claims: kept,
      nextQuestions: result.nextQuestions,
      topic: cleanTitle(form.get("topic")),
    });

    track("analyze_ok", {
      sessionId,
      meta: {
        latency_ms: Date.now() - started,
        model: result.meta?.model ?? null,
        prompt_tokens: result.meta?.promptTokens ?? null,
        output_tokens: result.meta?.outputTokens ?? null,
        audio_s: audioS,
        claims_total: scoped.length,
        claims_verified: kept.length,
        source,
        question_id: questionId,
      },
    });

    return NextResponse.json({ clip, droppedClaims: dropped, mode: runtimeMode() });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "เกิดข้อผิดพลาดที่ไม่รู้จัก";
    console.error("[/api/analyze]", msg);
    track("analyze_fail", {
      sessionId: sessionId || null,
      meta: {
        latency_ms: Date.now() - started,
        error_code: errorCode(e),
        audio_s: audioS,
        // ล้มแล้วไม่รู้ว่าตกที่โมเดลตัวไหนในห่วงโซ่ จึงบันทึกตัวหลักที่ตั้งไว้
        model: hasGemini() ? GEMINI_MODEL : "mock",
      },
    });
    if (e instanceof TimeoutError) {
      return NextResponse.json(
        { error: msg + " — คลิปนี้ยาวเกินไปสำหรับการประมวลผลครั้งเดียว ลองอัดสั้นลงเหลือ 1–2 นาทีแล้วส่งใหม่ เสียงเดิมยังอยู่ในเครื่อง" },
        { status: 504 }
      );
    }
    return NextResponse.json({ error: say(e) }, { status: 500 });
  }
}
