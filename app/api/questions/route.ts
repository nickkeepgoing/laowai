/**
 * POST /api/questions — ช่วยหลานคิดคำถามที่เหมาะกับท่านคนนี้
 * body JSON: { sessionId, topic, hint? }   hint = สิ่งที่หลานพิมพ์ เช่น "เคยขายก๋วยเตี๋ยวหน้าโรงเรียน"
 * ใช้สิ่งที่ท่านเคยเล่า คำถามที่ถามไปแล้ว และบ้านเกิด · ไม่ส่งชื่อท่านให้ AI และไม่บันทึกคำที่พิมพ์
 */
import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { getSession, listClips } from "@/lib/store";
import { knownFrom, suggestQuestions } from "@/lib/gemini";
import { cleanTitle } from "@/lib/journey";
import { withTimeout } from "@/lib/env";

export const maxDuration = 30;

const REGION = { central: "ภาคกลาง", north: "ภาคเหนือ", northeast: "ภาคอีสาน", south: "ภาคใต้" };

export async function POST(req: Request) {
  const denied = await guard(req, "questions", 20, 10 * 60_000, { login: true });
  if (denied) return denied;
  const body = await req.json().catch(() => ({}));
  const session = await getSession(String(body.sessionId ?? ""));
  if (!session) return NextResponse.json({ error: "ไม่พบผู้เล่าคนนี้" }, { status: 404 });
  try {
    const questions = await withTimeout(
      suggestQuestions({
        relation: session.relation,
        home: [session.province, session.region && REGION[session.region]].filter(Boolean).join(" "),
        topic: cleanTitle(body.topic) ?? "ชีวิตของท่าน",
        hint: String(body.hint ?? "").replace(/["\s]+/g, " ").trim().slice(0, 200),
        ...knownFrom(await listClips(session.id)),
      }),
      25_000,
      "การคิดคำถาม",
    );
    return NextResponse.json({ questions });
  } catch (e) {
    console.error("[/api/questions]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "ตอนนี้ AI คิดคำถามให้ไม่ได้ ลองอีกครั้ง หรือใช้คำถามที่พิมพ์ได้เลย" }, { status: 502 });
  }
}
