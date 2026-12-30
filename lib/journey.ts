/**
 * "ตอนนี้ต้องทำอะไรต่อ" ของแต่ละท่าน คำนวณจากข้อมูลจริงที่เดียวตรงนี้ ไม่ให้แต่ละหน้าเดากันเอง
 * หน้าจอบอกด้วยปุ่มทองปุ่มเดียว ไม่มีแถบขั้น 1-2-3-4 (เจ้าของโปรเจกต์ไม่เอา ดูเหมือนงาน AI)
 */

import type { Chapter, Clip, Session, Topic } from "./types";

/** ชื่อเรื่องที่ครอบครัวตั้งเอง มาจาก URL จึงต้องตัดให้สั้นและไม่มีอักขระแปลก · ว่าง = ไม่ได้ตั้ง */
export const cleanTitle = (v: unknown): string | undefined =>
  (typeof v === "string" && v.replace(/[\p{Cc}\p{Cf}<>]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60)) || undefined;

/**
 * เรื่องที่ครอบครัวตั้งเอง ไม่มีในชุดคำถาม — มีคำถามพื้นฐานให้เริ่มได้ทันที แล้วต่อด้วยคำถามจากสิ่งที่ท่านเล่า
 * ชื่อตรงกับหัวข้อที่มีอยู่ → ใช้หัวข้อนั้น ไม่สร้างบทชื่อซ้ำ
 */
export function ownTopic(title: string, topics: Topic[]): Topic {
  return (
    topics.find((t) => t.title === title) ?? {
      id: "own",
      title,
      icon: "",
      description: "",
      questions: [
        `เล่าเรื่อง${title}ให้ฟังหน่อยได้ไหมคะ`,
        "ตอนนั้นอยู่ที่ไหน มีใครอยู่ด้วยบ้างคะ",
        "ภาพไหนที่ยังจำได้ชัดที่สุดคะ",
        "มีใครพูดอะไรไว้ที่ยังจำได้ไหมคะ",
        "แล้วหลังจากนั้นเป็นยังไงต่อคะ",
      ].map((text) => ({ text })),
    }
  );
}

/**
 * คลิปที่ควรอยู่ในบทของหัวข้อนี้ — ตัดเรื่องของหัวข้ออื่น และเรื่องที่ลงบทอื่นไปแล้ว
 * คลิปตั้งแต่ v10 จำชื่อเรื่องตอนอัดไว้เอง คลิปเก่ากว่านั้นเดาจากคำถาม
 */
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
    (c) =>
      (c.topic ? c.topic === title : !otherQuestions.has(c.question)) &&
      !c.claims.some((cl) => usedElsewhere.has(cl.id)),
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
      body: `เรื่องของ${s.elderName}`,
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
      title: `หนังสือของ${s.elderName} พร้อมแล้ว`,
      body: `บท${chapters[0].title}`,
      cta: "เปิดหนังสือ",
      href: `/book/${s.bookToken ?? chapters[0].shareToken}`,
      alt: next && { label: `เล่าต่อเรื่อง${next.title}`, href: `${talk}?topic=${next.id}` },
    };
  }

  if (clips.length === 0)
    return {
      at: 1,
      title: `ถาม${s.elderName}ข้อแรก`,
      body: topics.find((t) => t.id === s.topic)?.title ?? "เลือกเรื่องได้ในหน้าอัด",
      cta: "เริ่มอัดเสียง",
      href: talk,
    };

  // หัวข้อของเรื่องที่ค้างอยู่ — คุยข้ามหัวข้อได้ จึงดูจากคำถามล่าสุด ไม่ใช่หัวข้อตอนเริ่ม
  const last = loose.at(-1) ?? clips.at(-1)!;
  const topic =
    topics.find((t) => (last.topic ? t.title === last.topic : t.questions.some((q) => q.text === last.question))) ??
    (last.topic ? undefined : topics.find((t) => t.id === s.topic));
  const href = topic ? `${talk}?topic=${topic.id}` : last.topic ? `${talk}?title=${encodeURIComponent(last.topic)}` : talk;
  return loose.length >= ENOUGH
    ? {
        at: 1,
        title: `${s.elderName}เล่าไว้แล้ว ${loose.length} เรื่อง`,
        body: topic?.title ?? last.topic ?? "",
        cta: "ทำเป็นหนังสือ",
        href: `${href}#compose`,
        alt: { label: "ถามข้อถัดไป", href },
      }
    : {
        at: 1,
        title: `ถาม${s.elderName}ข้อถัดไป`,
        body: [topic?.title ?? last.topic, `เล่าแล้ว ${clips.length} เรื่อง`].filter(Boolean).join(" · "),
        cta: "เล่าต่อ",
        href,
      };
}
