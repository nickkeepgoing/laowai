/**
 * GET /api/admin/export?kind=...&format=csv|jsonl — ไฟล์ส่งออกเพื่อวิจัย/ฝึก AI (เฉพาะทีมงาน)
 *
 *   kind=dialect      คู่คำถิ่นที่ "รับแล้ว" (csv หรือ jsonl)
 *   kind=sessions     ตัวแปรของครอบครัวที่ยอมให้วิจัย ไม่มีเนื้อหา
 *   kind=transcripts  บทถอดเสียงของครอบครัวที่ยอมให้วิจัยเท่านั้น (บันทึกการเข้าถึงทุกครั้ง)
 *
 * ⚠️ ทุกไฟล์ไม่มี: ชื่อผู้สูงอายุ ความสัมพันธ์ URL เสียง share token อีเมล
 * เลือกคอลัมน์แบบ "รายการที่อนุญาต" ไม่ใช่ "ตัดคอลัมน์ต้องห้ามออก"
 * เพื่อให้คอลัมน์ใหม่ที่ใครเพิ่มเข้าฐานข้อมูลในอนาคต ไม่หลุดออกไปในไฟล์เองโดยไม่ตั้งใจ
 * รหัสครอบครัวในไฟล์เป็นค่าแฮช ไม่ใช่ id จริง จึงย้อนกลับไปหาแถวในแอปตรง ๆ ไม่ได้
 */

import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin";
import { adminConsentedTranscripts, adminCorrections, adminSnapshot } from "@/lib/store";
import { toCsv, toJsonl } from "@/lib/analytics";

const ref = (id: string) => createHash("sha256").update(`laowai:${id}`).digest("hex").slice(0, 12);

function file(body: string, name: string, type: string) {
  return new NextResponse(body, {
    headers: {
      "Content-Type": `${type}; charset=utf-8`,
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(req: Request) {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;

  const url = new URL(req.url);
  const kind = url.searchParams.get("kind");
  const format = url.searchParams.get("format") === "jsonl" ? "jsonl" : "csv";
  const day = new Date().toISOString().slice(0, 10);

  try {
    if (kind === "dialect") {
      const rows = (await adminCorrections(admin))
        .filter((c) => c.status === "accepted")
        .map((c) => ({
          asr_text: c.asrText,
          human_text: c.humanText,
          region: c.region ?? null,
          // ผูกกับเสียงได้เฉพาะเมื่อครอบครัวยอมให้ใช้เสียงฝึก AI
          clip_id: c.audioConsent ? (c.clipId ?? null) : null,
          span_start_ms: c.audioConsent ? (c.spanStartMs ?? null) : null,
        }));
      if (format === "jsonl") return file(toJsonl(rows), `laowai-dialect-${day}.jsonl`, "application/x-ndjson");
      return file(
        toCsv(
          ["asr_text", "human_text", "region", "clip_id", "span_start_ms"],
          rows.map((r) => [r.asr_text, r.human_text, r.region, r.clip_id, r.span_start_ms])
        ),
        `laowai-dialect-${day}.csv`,
        "text/csv"
      );
    }

    if (kind === "sessions") {
      const snap = await adminSnapshot(admin, null);
      const rows = snap.sessions
        .filter((s) => s.researchConsent)
        .map((s) => {
          const clips = snap.clips.filter((c) => c.sessionId === s.id);
          return [
            ref(s.id),
            s.region,
            s.visitFrequency,
            s.relationCategory,
            s.topic,
            clips.length,
            Math.round((clips.reduce((n, c) => n + c.durationMs, 0) / 60_000) * 10) / 10,
            snap.chapters.some((c) => c.sessionId === s.id && c.approved) ? "yes" : "no",
            s.createdAt.slice(0, 10),
          ];
        });
      return file(
        toCsv(
          ["family_ref", "region", "visit_frequency", "relation_category", "topic", "clips", "audio_minutes", "approved", "started_on"],
          rows
        ),
        `laowai-research-sessions-${day}.csv`,
        "text/csv"
      );
    }

    if (kind === "transcripts") {
      const rows = await adminConsentedTranscripts(admin);
      return file(
        toCsv(
          ["family_ref", "topic", "region", "question", "transcript", "duration_s"],
          rows.map((r) => [ref(r.sessionId), r.topic, r.region, r.question, r.transcript, Math.round(r.durationMs / 1000)])
        ),
        `laowai-research-transcripts-${day}.csv`,
        "text/csv"
      );
    }

    return NextResponse.json({ error: "ไม่รู้จักไฟล์ชนิดนี้" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

/** ไฟล์ส่งออกอ่านอย่างเดียว — แต่ยังต้องตรวจสิทธิ์ก่อนตอบ 405 เพื่อไม่ให้คนนอกรู้ว่ามี route นี้ */
export async function POST() {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  return NextResponse.json({ error: "ใช้ GET เท่านั้น" }, { status: 405 });
}
