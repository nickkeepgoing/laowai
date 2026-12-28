/**
 * เส้นทางของครอบครัว 4 ขั้น — ใช้ชื่อเดียวกันทั้งหน้าแรก หน้าหลัก และทุกหน้าระหว่างทาง
 *
 * ผู้ใช้ต้องตอบได้ตลอดว่า "ตอนนี้อยู่ขั้นไหน แล้วต้องทำอะไรต่อ"
 * จึงคำนวณจากข้อมูลจริงที่เดียวตรงนี้ ไม่ให้แต่ละหน้าเดากันเอง
 */

import type { Chapter, Clip, Session, Topic } from "./types";

export const STEPS = ["รู้จักท่าน", "ฟังท่านเล่า", "ตรวจเรื่อง", "ได้หนังสือ"] as const;

/** คลิปที่ควรอยู่ในบทของหัวข้อนี้ — ตัดเรื่องของหัวข้ออื่น และเรื่องที่ลงบทอื่นไปแล้ว */
export function clipsForTopic(clips: Clip[], title: string, topics: Topic[], chapters: Chapter[]): Clip[] {
  const otherQuestions = new Set(
    topics.filter((t) => t.title !== title).flatMap((t) => t.questions.map((q) => q.text)),
  );
  // คำถามที่ซ้ำกันสองหัวข้อ ให้นับเป็นของหัวข้อนี้ด้วย
  for (const q of topics.find((t) => t.title === title)?.questions ?? []) otherQuestions.delete(q.text);
  const usedElsewhere = new Set(
    chapters.filter((c) => c.title !== title).flatMap((c) => c.paragraphs.flatMap((p) => p.claimIds)),
  );
  return clips.filter(
    (c) => !otherQuestions.has(c.question) && !c.claims.some((cl) => usedElsewhere.has(cl.id)),
  );
}

export type NextStep = {
  /** ขั้นที่กำลังทำ (0–3) · 4 = ครบแล้ว */
  at: number;
  title: string;
  body: string;
  cta: string;
  href: string;
  /** อีกทางที่ทำได้ตอนนี้ — มีได้ทางเดียว ไม่ให้ต้องเลือกเยอะ */
  alt?: { label: string; href: string };
};

/** เล่ากี่ข้อถึงชวนให้เรียบเรียง — น้อยกว่านี้บทจะสั้นจนไม่เป็นเรื่อง */
const ENOUGH = 3;

/** งานถัดไปของผู้เล่าคนนี้ · chapters/clips ส่งมาทั้งบ้านได้ กรองเอง */
export function nextStep(s: Session, allClips: Clip[], allChapters: Chapter[], topics: Topic[]): NextStep {
  const clips = allClips.filter((c) => c.sessionId === s.id);
  const chapters = allChapters.filter((c) => c.sessionId === s.id);
  const talk = `/interview/${s.id}`;

  const waiting = chapters.find((c) => !c.approved);
  if (waiting)
    return {
      at: 2,
      title: `อ่านทวนบท “${waiting.title}”`,
      body: "ฟังเทียบกับเสียงท่าน แก้ตรงที่ไม่ใช่ แล้วกดยืนยัน",
      cta: "ตรวจบทนี้",
      href: `/review/${waiting.id}`,
      alt: { label: "เล่าเรื่องต่อ", href: talk },
    };

  const used = new Set(chapters.flatMap((c) => c.paragraphs.flatMap((p) => p.claimIds)));
  // คลิปที่ AI จับใจความไม่ได้เลย ไม่มีทางลงหนังสือ ไม่นับว่าค้าง
  const loose = clips.filter((c) => c.claims.length > 0 && !c.claims.some((cl) => used.has(cl.id)));

  if (chapters.length > 0 && loose.length === 0) {
    const told = new Set(chapters.map((c) => c.title));
    const next = topics.find((t) => !told.has(t.title));
    return {
      at: 4,
      title: `หนังสือของ${s.elderName}พร้อมแล้ว`,
      body: "ส่งลิงก์ให้พี่น้องอ่านและฟังเสียงท่านได้เลย",
      cta: "เปิดหนังสือ",
      href: `/book/${chapters[0].shareToken}`,
      alt: next && { label: `เล่าต่อเรื่อง${next.title}`, href: `${talk}?topic=${next.id}` },
    };
  }

  if (clips.length === 0)
    return {
      at: 1,
      title: `ถาม${s.elderName}ข้อแรก`,
      body: "อ่านคำถามให้ท่านฟัง แล้วกดอัด ข้อละ\u00a01–3\u00a0นาที",
      cta: "เริ่มอัดเสียง",
      href: talk,
    };

  // หัวข้อของเรื่องที่ค้างอยู่ — คุยข้ามหัวข้อได้ จึงดูจากคำถามล่าสุด ไม่ใช่หัวข้อตอนเริ่ม
  const last = loose.at(-1) ?? clips.at(-1)!;
  const topic = topics.find((t) => t.questions.some((q) => q.text === last.question)) ?? topics.find((t) => t.id === s.topic);
  const href = topic ? `${talk}?topic=${topic.id}` : talk;
  return loose.length >= ENOUGH
    ? {
        at: 1,
        title: `${s.elderName}เล่าไว้แล้ว ${loose.length} เรื่อง`,
        body: "พอทำเป็นบทแรกได้แล้ว หรือจะถามต่ออีกหน่อยก็ได้",
        cta: "เรียบเรียงเป็นบท",
        href: `${href}#compose`,
        alt: { label: "ถามข้อถัดไป", href },
      }
    : {
        at: 1,
        title: `ถาม${s.elderName}ข้อถัดไป`,
        body: `เล่าไว้แล้ว ${clips.length} เรื่อง เปิดคำถามที่ยังไม่ได้ถามไว้ให้แล้ว`,
        cta: "เล่าต่อ",
        href,
      };
}
