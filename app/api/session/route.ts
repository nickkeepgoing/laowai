/**
 * /api/session — ผู้เล่า 1 ท่าน
 *
 * POST   เพิ่มผู้เล่า ต้องมีเอกสารยินยอมที่เซ็นแล้วเสมอ (ลายเซ็นบนจอ หรือรูปถ่ายท่าน/ใบที่เซ็นบนกระดาษ)
 *        บังคับที่ระดับ API จึงไม่มีทางข้ามได้ ข้อความในเอกสารสร้างที่เซิร์ฟเวอร์ ไม่รับจาก browser
 * PATCH  ยกเลิกความยินยอมเพิ่มเติมข้อใดข้อหนึ่ง (วิจัย / ฝึก AI)
 * DELETE ถอนความยินยอมทั้งหมด = ลบทุกอย่างของผู้เล่าคนนี้
 *
 * POST body: multipart/form-data
 *   elderName, relation, topic
 *   consentVersion  ฉบับที่ท่านอ่านบนจอ · ไม่ตรงกับฉบับปัจจุบัน = ให้โหลดหน้าใหม่แล้วอ่านใหม่
 *   consentAgreed   "1" = ติ๊กยืนยันว่าอ่านหรือฟังครบแล้ว
 *   signature, photo  File รูป PNG/JPG/WebP ไม่เกิน 2 MB (อย่างน้อยหนึ่งอย่าง)
 *   region, province, visitFrequency   ไม่บังคับ
 *   researchConsent, audioTrainingConsent   "1" = ยอม (ค่าเริ่มต้น: ไม่ยอม)
 */

import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { createSession, deleteMyFamilyData, myProfile, track, withdrawExtraConsent } from "@/lib/store";
import { CONSENT_VERSION, consentDocument } from "@/lib/consent";
import { readImage, type ImageBytes } from "@/lib/image";
import { runtimeMode } from "@/lib/env";

const no = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  try {
    const denied = await guard(req, "session", 20, 60 * 60_000, { login: true });
    if (denied) return denied;
    const form = await req.formData();
    const text = (k: string, max: number) => String(form.get(k) ?? "").replace(/\s+/g, " ").trim().slice(0, max);
    const elderName = text("elderName", 80);
    if (!elderName) return no("ต้องระบุชื่อผู้เล่า");

    if (form.get("consentAgreed") !== "1") return no("ต้องได้รับความยินยอมจากผู้เล่าก่อนเริ่มบันทึก");
    if (form.get("consentVersion") !== CONSENT_VERSION)
      return no("เอกสารยินยอมมีฉบับใหม่ โหลดหน้านี้ใหม่แล้วให้ท่านอ่านอีกครั้ง", 409);

    const evidence: { signature?: ImageBytes; photo?: ImageBytes } = {};
    for (const k of ["signature", "photo"] as const) {
      const f = form.get(k);
      if (!(f instanceof Blob) || f.size === 0) continue;
      const img = await readImage(f);
      if (typeof img === "string") return no(img, 415);
      evidence[k] = img;
    }
    if (!evidence.signature && !evidence.photo) return no("ต้องมีลายเซ็นหรือรูปถ่ายของผู้เล่า");

    const REGIONS = ["central", "north", "northeast", "south"] as const;
    const FREQ = ["together", "weekly", "monthly", "fewTimesAYear"] as const;
    const pick = <T extends readonly string[]>(v: unknown, allowed: T) =>
      allowed.includes(String(v) as T[number]) ? (String(v) as T[number]) : undefined;

    const session = await createSession({
      elderName,
      relation: text("relation", 40),
      topic: text("topic", 60),
      region: pick(form.get("region"), REGIONS),
      visitFrequency: pick(form.get("visitFrequency"), FREQ),
      // ต้องเป็น "1" เท่านั้น ค่าอื่นหรือไม่ส่งมา = ไม่ยอม
      researchConsent: form.get("researchConsent") === "1",
      audioTrainingConsent: form.get("audioTrainingConsent") === "1",
      consentVersion: CONSENT_VERSION,
      consentMethod: "written",
      consent: { document: consentDocument(elderName, (await myProfile())?.name ?? ""), ...evidence },
      province: text("province", 60) || undefined,
    });

    // session สร้างได้ต่อเมื่อมีความยินยอมแล้วเท่านั้น สองเหตุการณ์นี้จึงเกิดพร้อมกันเสมอ
    track("session_started", { sessionId: session.id, region: session.region });
    track("consent_recorded", {
      sessionId: session.id,
      region: session.region,
      meta: {
        method: evidence.signature ? "signature" : "photo",
        research: session.researchConsent === true,
        audio_training: session.audioTrainingConsent === true,
      },
    });

    return NextResponse.json({ session, mode: runtimeMode() });
  } catch (e) {
    return fail(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const denied = await guard(req, "session-edit", 30, 10 * 60_000, { login: true });
    if (denied) return denied;
    const { sessionId, withdraw } = await req.json().catch(() => ({}));
    if (withdraw !== "researchConsent" && withdraw !== "audioTrainingConsent") return no("ข้อมูลไม่ถูกต้อง");
    return (await withdrawExtraConsent(String(sessionId ?? ""), withdraw))
      ? NextResponse.json({ ok: true })
      : no("ไม่พบผู้เล่าคนนี้", 404);
  } catch (e) {
    return fail(e);
  }
}

/** ส่ง confirm มาด้วยเสมอ กันการยิงเปล่า · ลบได้เฉพาะของบัญชีที่ล็อกอินอยู่ (ตรวจใน deleteMyFamilyData) */
export async function DELETE(req: Request) {
  try {
    if (!(await myProfile())) return no("ต้องเข้าสู่ระบบก่อน", 401);
    const denied = await guard(req, "session-edit", 30, 10 * 60_000, { login: true });
    if (denied) return denied;
    const { sessionId, confirm } = await req.json().catch(() => ({}));
    if (typeof sessionId !== "string" || !sessionId || confirm !== "ถอนความยินยอม") return no("ต้องยืนยันการลบก่อน");
    const gone = await deleteMyFamilyData(sessionId);
    return gone.length ? NextResponse.json({ sessionIds: gone }) : no("ไม่พบผู้เล่าคนนี้", 404);
  } catch (e) {
    return fail(e);
  }
}

function fail(e: unknown) {
  const msg = e instanceof Error ? e.message : "เกิดข้อผิดพลาดที่ไม่รู้จัก";
  console.error("[/api/session]", msg);
  return NextResponse.json({ error: msg }, { status: 500 });
}
