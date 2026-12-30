/**
 * เรียก Gemini 2 "แบบ" ไม่ใช่ 2 "ครั้ง"
 *
 *   1. analyzeAudio()   ไฟล์เสียง → transcript + claims + คำถามต่อ   (ไม่แยก STT ออกมา)
 *      ยิง 1 ครั้งต่อ "คลิป"
 *   2. composeChapter() claims    → ย่อหน้าหนังสือ + flags
 *      ยิง 1 ครั้งต่อ "บท"
 *
 * ดังนั้น 1 บทที่มี N คลิป = N+1 ครั้ง เช่น 5 คลิป = 6 ครั้ง
 * (เคยเขียนว่า "2 ครั้งต่อหัวข้อ" ซึ่งผิด และทำให้ประเมินต้นทุนผิดตาม)
 *
 * ไม่มี GEMINI_API_KEY → ถอยไปใช้ mock อัตโนมัติ แอปไม่พัง
 *
 * ⚠️ กฎเหล็กของ prompt: `quote` ต้องเป็นถ้อยคำต้นฉบับคำต่อคำ
 * เพราะเราเอาไปตรวจด้วย verifyClaim() ถ้า AI เกลาคำ claim จะตกทันที
 * ย้ำในคำสั่งหลายรอบเพราะนี่คือจุดที่โมเดลชอบพลาดที่สุด
 */

import { GoogleGenAI } from "@google/genai";
import { HELP } from "./help";
import type { Claim, Clip, Paragraph } from "./types";
import { GEMINI_API_KEY, GEMINI_MODEL, hasGemini, hasSupabase } from "./env";
import { demoClips } from "./demo";
import { verifyClaims } from "./verify";
import {
  ANALYZE_PROMPT,
  ANALYZE_SCHEMA,
  COMPOSE_PROMPT,
  COMPOSE_SCHEMA,
  HELP_PROMPT,
  HELP_SCHEMA,
  QUESTIONS_PROMPT,
  QUESTIONS_SCHEMA,
} from "./prompts";

let _ai: GoogleGenAI | null = null;
// httpOptions.apiVersion: JSON mode (responseSchema) มีเฉพาะใน v1beta
// ถ้าไม่ระบุ SDK จะยิงไป v1 แล้วได้ 400 INVALID_ARGUMENT
const ai = () =>
  (_ai ??= new GoogleGenAI({
    apiKey: GEMINI_API_KEY,
    httpOptions: { apiVersion: "v1beta" },
  }));

export type AnalyzeResult = {
  transcript: string;
  claims: Claim[];
  nextQuestions: string[];
  /** ข้อมูลการเรียกโมเดล ใช้ในหน้า /admin/ai (optional — ไม่มีก็ไม่พัง) */
  meta?: AiMeta;
};

/**
 * โมเดลไหนตอบจริง และใช้ token เท่าไร
 *
 * ต้องรู้เพราะ callModel สลับไปโมเดลสำรองเองเงียบ ๆ ตอน Google ไม่ว่าง
 * ถ้าไม่บันทึก เราจะเทียบคุณภาพก่อน/หลังแก้ prompt ไม่ได้ เพราะไม่รู้ว่าวัดจากโมเดลตัวไหน
 */
export type AiMeta = {
  model: string;
  promptTokens: number | null;
  outputTokens: number | null;
};

type Usage = { usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number } };
const usage = (res: Usage, model: string): AiMeta => ({
  model,
  promptTokens: res.usageMetadata?.promptTokenCount ?? null,
  outputTokens: res.usageMetadata?.candidatesTokenCount ?? null,
});

/* ──────────────── ลองซ้ำเมื่อฝั่ง Google ไม่ว่าง ────────────────
 *
 * เจอจริงตอนซ้อม demo: Gemini ตอบ 503 UNAVAILABLE
 * "This model is currently experiencing high demand"
 *
 * นี่ไม่ใช่ความผิดของโค้ดเรา และหายเองในไม่กี่วินาที
 * แต่ถ้าเกิดตอนสาธิตสดแล้วเราไม่ลองซ้ำ ผู้ใช้จะเห็นแค่ว่าระบบพัง
 *
 * กลยุทธ์: ลองซ้ำแบบถอยเวลาเพิ่มขึ้น และถ้ายังไม่ได้ค่อยสลับไปโมเดลสำรอง
 * ทั้งหมดต้องจบภายในเพดาน 45 วินาทีที่ route ตั้งไว้
 */

/** เสียง 5 นาทีหรือบทยาว ๆ ใช้ไม่ถึงครึ่ง · กันโมเดลวนพิมพ์คำเดิมจนเต็มเพดาน 65,000 ซึ่งคิดเงินทุกคำ */
const MAX_OUT = 16_384;

export type Candidate = { model: string; thinking: boolean };

/**
 * ลำดับโมเดลที่จะลอง — ตัวเลขข้างล่างวัดด้วย config ของเราเมื่อ 19 พ.ย. 2569
 *
 * ธ.ค. 2569: Google ปิด gemini-2.5-flash แล้ว (1 ธ.ค.) ตัวหลักจึงเป็น 3.5-flash-lite
 * gemini-3.8-flash น่าจะถอดเสียงแม่นกว่า แต่ยังไม่เคยวัดเวลา จึงไว้ท้ายสุด
 * ก่อนเลื่อนเป็นตัวหลัก: ตั้ง GEMINI_MODEL แล้วรัน npm run test:gemini ด้วยเสียงจริง
 *
 * ⚠️ โมเดลตระกูล lite ไม่รองรับ thinkingConfig จะตอบ 400 INVALID_ARGUMENT
 *    จึงต้องกำกับไว้เป็นรายตัว ไม่ใช่ส่ง config ชุดเดียวกันให้ทุกตัว
 *
 * ผลที่วัดได้:
 *   gemini-2.5-flash + thinking   1.4 วิ   ✕ ปิดแล้ว 1 ธ.ค. 2569
 *   gemini-flash-lite-latest      0.75 วิ  ← สำรอง เป็น alias จึงไม่มีวันตกรุ่น
 *   gemini-3.5-flash-lite         1.1 วิ   ← ตัวหลัก
 *   gemini-3.5-flash              83 วิ    ✕ ช้าเกินกว่าจะใช้สำรอง
 *   gemini-2.0-flash              404      ✕ Google ปลดระวางแล้ว
 */
const MODEL_CHAIN: Candidate[] = [
  { model: GEMINI_MODEL, thinking: /2\.5-flash$/.test(GEMINI_MODEL) },
  { model: "gemini-flash-lite-latest", thinking: false },
  { model: "gemini-3.5-flash-lite", thinking: false },
  { model: "gemini-3.8-flash", thinking: false },
].filter((c, i, a) => a.findIndex((x) => x.model === c.model) === i);

/** ฝั่งผู้ให้บริการไม่ว่างชั่วคราว = ลองโมเดลเดิมซ้ำแล้วมีโอกาสผ่าน */
function isBusy(e: unknown): boolean {
  const s = e instanceof Error ? e.message : String(e);
  return /\b(429|500|502|503|504)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|deadline/i.test(
    s
  );
}

/**
 * โมเดลนี้ใช้ไม่ได้ (ถูกปลดระวาง หรือไม่รองรับ config ของเรา) = ข้ามไปตัวถัดไป
 *
 * บทเรียน: ครั้งก่อนผมใส่ gemini-2.5-flash-lite เป็นตัวสำรอง ซึ่ง Google
 * ปลดระวางไปแล้ว พอมันตอบ 404 โค้ดถือว่าเป็น error ร้ายแรงเลยหยุดทั้งห่วงโซ่
 * ตัวสำรองที่เสียจึงทำให้ทั้งระบบพัง ซึ่งแย่กว่าไม่มีตัวสำรองเสียอีก
 */
function isDeadModel(e: unknown): boolean {
  const s = e instanceof Error ? e.message : String(e);
  return /\b404\b|NOT_FOUND|no longer available|INVALID_ARGUMENT|invalid argument/i.test(s);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * เรียกโมเดลโดยลองซ้ำและสลับโมเดลให้อัตโนมัติ
 * คืน error ตัวสุดท้ายถ้าหมดทุกทางแล้วยังไม่ผ่าน
 */
async function callModel<T>(
  run: (c: Candidate) => Promise<T>
): Promise<{ value: T; model: string }> {
  let last: unknown;

  for (const cand of MODEL_CHAIN) {
    // ตัวหลักลอง 2 ครั้ง (ถอย 1.2 วินาที) ตัวสำรองลองตัวละครั้ง
    const tries = cand === MODEL_CHAIN[0] ? 2 : 1;

    for (let i = 0; i < tries; i++) {
      try {
        return { value: await run(cand), model: cand.model };
      } catch (e) {
        last = e;

        if (isDeadModel(e)) {
          // โมเดลนี้ใช้ไม่ได้เลย ลองซ้ำก็ไม่ช่วย — ข้ามไปตัวถัดไปทันที
          console.warn(`[gemini] ${cand.model} ใช้ไม่ได้ — ข้ามไปตัวถัดไป`);
          break;
        }
        if (!isBusy(e)) throw e; // ผิดจริง เช่น prompt พัง — หยุดทันที อย่าเผาเวลา

        console.warn(`[gemini] ${cand.model} ไม่ว่าง (ครั้งที่ ${i + 1}) — ลองต่อ`);
        if (i + 1 < tries) await wait(1200);
      }
    }
  }

  throw new Error(
    "ตอนนี้ผู้ให้บริการ AI มีผู้ใช้งานหนาแน่น ลองกดส่งอีกครั้งในอีกสักครู่ — เสียงที่อัดไว้ยังอยู่ในเครื่อง ไม่ได้หายไปไหน" +
      (last instanceof Error ? ` (${last.message.slice(0, 80)})` : "")
  );
}

/**
 * มีฐานข้อมูลจริงแต่ลืมใส่กุญแจ AI = ต้องหยุด
 * ไม่งั้นเรื่องตัวอย่างจะถูกบันทึกเป็น "คำพูดของท่าน" ในคลังของครอบครัวจริง
 */
function needRealAi() {
  if (!hasGemini() && hasSupabase()) {
    throw new Error("ระบบถอดเสียงยังไม่เปิดใช้งาน เสียงที่อัดไว้ยังอยู่ในเครื่อง ติดต่อทีมงานได้เลย");
  }
}

/* ────────────────────────── 1. เสียง → Claim ────────────────────────── */

export async function analyzeAudio(
  audio: Blob,
  question: string,
  durationMs: number,
  /** สิ่งที่ท่านเคยเล่าและคำถามที่ถามไปแล้ว — คำถามถัดไปจะได้ต่อเนื่องและไม่ซ้ำ */
  known: Known = { told: [], asked: [] }
): Promise<AnalyzeResult> {
  needRealAi();
  if (!hasGemini()) return mockAnalyze();

  const base64 = Buffer.from(await audio.arrayBuffer()).toString("base64");
  const { value: res, model } = await callModel((c) =>
    ai().models.generateContent({
    model: c.model,
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: audio.type || "audio/webm", data: base64 } },
          { text: ANALYZE_PROMPT(question, known.told, known.asked) },
        ],
      },
    ],
    config: {
      temperature: 0.2, // ต่ำ เพราะเราต้องการความซื่อตรงต่อต้นฉบับ ไม่ใช่ความสร้างสรรค์
      // ปิด thinking: งานถอดเสียงไม่ต้องคิด และ 2.5-flash เผา thinking token
      // จนช้าถึง 4 นาทีตอนเจอเสียงที่ฟังไม่ออก (วัดจริงแล้ว)
      // ⚠️ ส่งเฉพาะโมเดลที่รองรับ — ตระกูล lite จะตอบ 400 ถ้าส่งไปด้วย
      ...(c.thinking ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      maxOutputTokens: MAX_OUT,
      responseMimeType: "application/json",
      responseSchema: ANALYZE_SCHEMA,
    },
    })
  );

  const raw = JSON.parse(res.text ?? "{}");
  const transcript: string = raw.transcript ?? "";

  // ติด id + clamp timestamp ให้อยู่ในช่วงไฟล์จริง แล้วค่อยตรวจ
  const claims: Claim[] = (raw.claims ?? []).map(
    (c: Record<string, unknown>, i: number): Claim => ({
      id: `c${i + 1}`,
      quote: String(c.quote ?? ""),
      summary: String(c.summary ?? ""),
      startMs: Math.max(0, Math.min(Number(c.startMs) || 0, durationMs)),
      endMs: Math.max(0, Math.min(Number(c.endMs) || 0, durationMs)),
      verified: false,
    })
  );

  return {
    transcript,
    claims: verifyClaims(transcript, claims), // ← ตรวจด้วยโค้ด ไม่เชื่อ AI
    nextQuestions: (raw.nextQuestions ?? []).slice(0, 3).map(String),
    meta: usage(res, model),
  };
}

/* ─────────────────────── คำถามที่เหมาะกับท่านคนนี้ ─────────────────────── */

export type Known = { told: string[]; asked: string[] };

/** ย่อจากคลิปที่มี — เอาเฉพาะใจความล่าสุด พอให้ถามต่อได้โดยไม่ต้องส่งบทถอดเสียงทั้งหมด */
export const knownFrom = (clips: Clip[]): Known => ({
  told: clips.flatMap((c) => c.claims.map((x) => x.summary)).slice(-30),
  asked: clips.map((c) => c.question).slice(-40),
});

export async function suggestQuestions(p: Parameters<typeof QUESTIONS_PROMPT>[0]): Promise<string[]> {
  needRealAi();
  if (!hasGemini()) {
    const about = p.hint || p.topic;
    return [`เล่าเรื่อง${about}ให้ฟังหน่อยได้ไหมคะ`, `ใครเป็นคนสอนหรือพาไปรู้จัก${about}คะ`, `จำอะไรเกี่ยวกับ${about}ได้ชัดที่สุดคะ`];
  }
  const { value: res } = await callModel((c) =>
    ai().models.generateContent({
      model: c.model,
      contents: QUESTIONS_PROMPT(p),
      config: { temperature: 0.8, ...(c.thinking ? { thinkingConfig: { thinkingBudget: 0 } } : {}), responseMimeType: "application/json", responseSchema: QUESTIONS_SCHEMA },
    })
  );
  const raw = JSON.parse(res.text ?? "{}");
  return (raw.questions ?? []).map((q: unknown) => String(q).trim().slice(0, 200)).filter(Boolean).slice(0, 5);
}

/** ผู้ช่วยตอบวิธีใช้ ตอบจากคู่มือใน lib/help.ts เท่านั้น */
export async function answerHelp(q: string): Promise<{ answer: string; id: string }> {
  const { value: res } = await callModel((c) =>
    ai().models.generateContent({
      model: c.model,
      contents: HELP_PROMPT(q, HELP),
      config: { temperature: 0.2, maxOutputTokens: 600, ...(c.thinking ? { thinkingConfig: { thinkingBudget: 0 } } : {}), responseMimeType: "application/json", responseSchema: HELP_SCHEMA },
    })
  );
  const raw = JSON.parse(res.text ?? "{}");
  return { answer: String(raw.answer ?? "").trim().slice(0, 600), id: String(raw.id ?? "") };
}

/* ─────────────────────── 2. Claim → ย่อหน้าหนังสือ ─────────────────────── */

export async function composeChapter(
  title: string,
  elderName: string,
  /** ถ้อยคำที่ตรวจแล้ว แยกตามคำถาม — หนึ่งคำถามเป็นหนึ่งเรื่องในเล่ม */
  talks: { question: string; claims: Claim[] }[],
  /** รับข้อมูลการเรียกโมเดลไปบันทึก (optional) */
  onMeta?: (m: AiMeta) => void
): Promise<{ paragraphs: Paragraph[]; quoteId?: string }> {
  needRealAi();
  const claims = talks.flatMap((t) => t.claims);
  if (!hasGemini()) {
    onMeta?.({ model: "mock", promptTokens: null, outputTokens: null });
    return { paragraphs: mockCompose(claims) };
  }

  const { value: res, model } = await callModel((c) =>
    ai().models.generateContent({
    model: c.model,
    contents: COMPOSE_PROMPT(title, elderName, talks),
    config: {
      temperature: 0.4,
      maxOutputTokens: MAX_OUT,
      responseMimeType: "application/json",
      responseSchema: COMPOSE_SCHEMA,
    },
    })
  );

  onMeta?.(usage(res, model));
  const raw = JSON.parse(res.text ?? "{}");
  const valid = new Set(claims.map((c) => c.id));

  const paragraphs = (raw.paragraphs ?? [])
    .map(
      (p: Record<string, unknown>, i: number): Paragraph => ({
        id: `p${i + 1}`,
        text: String(p.text ?? "").trim(),
        // กัน AI อ้าง claim id ที่ไม่มีอยู่จริง
        claimIds: (p.claimIds as string[] ?? []).filter((id) => valid.has(id)),
        flags: ((p.flags as string[]) ?? []).map(String),
      })
    )
    // ย่อหน้าที่ไม่มีหลักฐานเลย = ไม่มีสิทธิ์อยู่ในหนังสือ
    .filter((p: Paragraph) => p.text.length > 0 && p.claimIds.length > 0);
  return { paragraphs, quoteId: valid.has(raw.quoteId) ? String(raw.quoteId) : undefined };
}

/* ────────────────────────────── mock ────────────────────────────── */

function mockAnalyze(): AnalyzeResult {
  const src = demoClips[Math.floor(Math.random() * demoClips.length)];
  return {
    transcript: src.transcript,
    claims: src.claims,
    nextQuestions: src.nextQuestions,
    meta: { model: "mock", promptTokens: null, outputTokens: null },
  };
}

function mockCompose(claims: Claim[]): Paragraph[] {
  return claims
    .filter((c) => c.verified)
    .map((c, i) => ({
      id: `p${i + 1}`,
      text: c.quote,
      claimIds: [c.id],
      flags: [],
    }));
}
