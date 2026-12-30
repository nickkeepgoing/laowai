/**
 * POST /api/forget — "ปุ่มลืม"
 *
 * ถ้าผู้สูงอายุเผลอเล่าเรื่องที่ไม่อยากให้บันทึก (ความลับครอบครัว เรื่องสุขภาพ)
 * ครอบครัวต้องลบได้ทันที และต้องลบให้ "หมดจริง" ไม่ใช่แค่ซ่อน
 *
 * ลบ 4 ชั้นพร้อมกัน:
 *   1. ตัวคลิปเสียง
 *   2. claim ทุกอันที่มาจากคลิปนั้น
 *   3. ย่อหน้าในหนังสือที่อ้าง claim เหล่านั้น
 *   4. correction ที่ผูกกับคลิปนั้น (เฉพาะที่ opt-in ไว้ — ที่ไม่ opt-in ไม่มี clipId อยู่แล้ว)
 *
 * ข้อ 4 สำคัญ: ถ้าเราบอกผู้ใช้ว่า "ลบได้" แล้วยังเก็บคู่ข้อความไว้ใน dataset
 * เราก็โกหกเขา และจะตอบกรรมการเรื่อง PDPA ไม่ได้
 *
 * body JSON: { clipId, sessionId, chapterId? }
 * chapterId = บทที่เปิดอยู่ ใช้เลือกว่าจะส่งบทไหนกลับไปให้หน้าจอ · ย่อหน้าถูกลบจาก "ทุกบท" ของท่านเสมอ
 * คืน: { removedClaimIds, removedParagraphs, removedCorrections, chapter }
 */

import { NextResponse } from "next/server";
import {
  deleteClip,
  deleteCorrectionsOfClip,
  currentUserId,
  forgetParagraphs,
  listClips,
  saveDeletionLog,
  track,
} from "@/lib/store";
import { guard, say } from "@/lib/guard";

export async function POST(req: Request) {
  try {
    const denied = await guard(req, "forget", 60, 10 * 60_000, { login: true });
    if (denied) return denied;
    const { clipId, sessionId, chapterId } = await req.json();
    if (!clipId || !sessionId) {
      return NextResponse.json({ error: "ต้องระบุ clipId และ sessionId" }, { status: 400 });
    }

    const clips = await listClips(String(sessionId));
    const target = clips.find((c) => c.id === clipId);
    if (!target) {
      return NextResponse.json({ error: "ไม่พบคลิปนี้" }, { status: 404 });
    }

    const removedClaimIds = target.claims.map((c) => c.id);

    // คำในหนังสือก่อน คลิปทีหลัง: พังกลางทางแล้วคลิปยังอยู่ ครอบครัวกดลบซ้ำได้จนหมดจริง
    const { removed: removedParagraphs, chapters } = await forgetParagraphs(String(sessionId), removedClaimIds);
    const chapter = chapters.find((c) => c.id === chapterId) ?? null;

    // ลบ correction ก่อนลบคลิป เพื่อให้นับจำนวนได้ในโหมด memory
    // (โหมด Supabase มี on delete cascade อยู่แล้ว แต่ลบตรง ๆ จะได้ตัวเลขกลับมารายงาน)
    const removedCorrections = await deleteCorrectionsOfClip(String(clipId));
    await deleteClip(String(clipId));

    // หลักฐานว่าลบจริง (PDPA) — มีแค่จำนวน ห้ามใส่เนื้อหาที่เพิ่งลบเข้าไปเด็ดขาด
    saveDeletionLog({
      sessionId: String(sessionId),
      userId: await currentUserId(),
      clipsRemoved: 1,
      claimsRemoved: removedClaimIds.length,
      paragraphsRemoved: removedParagraphs,
      correctionsRemoved: removedCorrections,
    });
    track("forget_used", {
      sessionId: String(sessionId),
      meta: { paragraphs_removed: removedParagraphs },
    });

    return NextResponse.json({
      removedClaimIds,
      removedParagraphs,
      removedCorrections,
      chapter,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "เกิดข้อผิดพลาดที่ไม่รู้จัก";
    console.error("[/api/forget]", msg);
    return NextResponse.json({ error: say(e) }, { status: 500 });
  }
}
