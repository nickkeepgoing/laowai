/**
 * POST /api/session — เริ่มเก็บเรื่องของผู้สูงอายุ 1 ท่าน
 *
 * ⚠️ ต้องมีความยินยอมเสมอ อย่างใดอย่างหนึ่ง บังคับที่ระดับ API เพื่อให้ไม่มีทางข้ามได้แม้แต่ตอน demo
 *   - consentAudio: เสียงที่ท่านพูดคำว่ายินยอมด้วยตัวเอง (หลักฐานแน่นที่สุด แนะนำ)
 *   - consentMethod="written" + consentText + consentAgreed="1":
 *     หลานอ่านข้อความให้ท่านฟังแล้วยืนยันแทน สำหรับบ้านที่ท่านไม่สะดวกอัดเสียง
 *     เก็บข้อความที่อ่านจริงไว้ทั้งประโยค จะได้ตรวจย้อนได้ว่าท่านยินยอมกับอะไร
 *
 * body: multipart/form-data
 *   elderName    string
 *   relation     string   เช่น "ยาย"
 *   topic        string   id ของหัวข้อจาก data/questions.json
 *   consentAudio File     เสียงยินยอมของท่าน (ถ้าเลือกแบบอัดเสียง)
 *   consentMethod / consentText / consentAgreed   (ถ้าเลือกแบบลายลักษณ์อักษร)
 *   province     string   จังหวัดบ้านเกิด ไม่บังคับ
 *   region          string  central|north|northeast|south — ติดป้ายให้ dataset ภาษาถิ่น
 *   visitFrequency  string  together|weekly|monthly|fewTimesAYear — ข้อมูล persona
 *   researchConsent      "1" = ยอมให้ทีมวิจัยอ่านเนื้อหาจริง (ค่าเริ่มต้น: ไม่ยอม)
 *   audioTrainingConsent "1" = ยอมให้ผูกคู่คำถิ่นกับเสียงเพื่อฝึก AI (ค่าเริ่มต้น: ไม่ยอม)
 */

import { NextResponse } from "next/server";
import { audioProblem, guard } from "@/lib/guard";
import { createSession, putAudio, track } from "@/lib/store";

/**
 * ถ้อยคำความยินยอม 2 ข้อบนหน้า /interview/new ฉบับนี้
 * ถ้าแก้ถ้อยคำเมื่อไร ต้องเปลี่ยนค่านี้ด้วย จะได้รู้ว่าแต่ละครอบครัวยอมตามข้อความฉบับไหน
 */
const CONSENT_VERSION = "2026-12-v2";
import { runtimeMode } from "@/lib/env";

export async function POST(req: Request) {
  try {
    const denied = await guard(req, "session", 20, 60 * 60_000, { login: true });
    if (denied) return denied;
    const form = await req.formData();
    const elderName = String(form.get("elderName") ?? "").trim().slice(0, 80);
    const relation = String(form.get("relation") ?? "").trim().slice(0, 40);
    const topic = String(form.get("topic") ?? "").trim();
    const consent = form.get("consentAudio");

    if (!elderName) {
      return NextResponse.json({ error: "ต้องระบุชื่อผู้เล่า" }, { status: 400 });
    }
    const consentText = String(form.get("consentText") ?? "").trim().slice(0, 2000);
    const written =
      !(consent instanceof Blob) &&
      form.get("consentMethod") === "written" &&
      form.get("consentAgreed") === "1" &&
      consentText.length > 0;
    if (!(consent instanceof Blob) && !written) {
      return NextResponse.json(
        { error: "ต้องได้รับความยินยอมจากผู้เล่าก่อนเริ่มบันทึก (อัดเสียง หรือยืนยันเป็นข้อความ)" },
        { status: 400 }
      );
    }

    const bad = consent instanceof Blob ? audioProblem(consent) : null;
    if (bad) return NextResponse.json({ error: bad }, { status: 400 });

    const REGIONS = ["central", "north", "northeast", "south"] as const;
    const FREQ = ["together", "weekly", "monthly", "fewTimesAYear"] as const;
    const pick = <T extends readonly string[]>(v: unknown, allowed: T) =>
      allowed.includes(String(v) as T[number]) ? (String(v) as T[number]) : undefined;

    const consentAudioUrl =
      consent instanceof Blob ? await putAudio(consent, `consent-${Date.now()}.webm`) : null;
    const session = await createSession({
      elderName,
      relation,
      topic,
      consentAudioUrl,
      region: pick(form.get("region"), REGIONS),
      visitFrequency: pick(form.get("visitFrequency"), FREQ),
      // ต้องเป็น "1" เท่านั้น ค่าอื่นหรือไม่ส่งมา = ไม่ยอม
      researchConsent: form.get("researchConsent") === "1",
      audioTrainingConsent: form.get("audioTrainingConsent") === "1",
      consentVersion: CONSENT_VERSION,
      consentMethod: consentAudioUrl ? "voice" : "written",
      consentText: consentText || undefined,
      province: String(form.get("province") ?? "").trim().slice(0, 60) || undefined,
    });

    // session สร้างได้ต่อเมื่อมีความยินยอมแล้วเท่านั้น สองเหตุการณ์นี้จึงเกิดพร้อมกันเสมอ
    track("session_started", { sessionId: session.id, region: session.region });
    track("consent_recorded", {
      sessionId: session.id,
      region: session.region,
      meta: {
        method: session.consentMethod ?? "voice",
        research: session.researchConsent === true,
        audio_training: session.audioTrainingConsent === true,
      },
    });

    return NextResponse.json({ session, mode: runtimeMode() });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "เกิดข้อผิดพลาดที่ไม่รู้จัก";
    console.error("[/api/session]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
