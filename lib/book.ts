/**
 * ข้อมูลดิบ → โครงของหนังสือ ใช้ร่วมกันทั้งเล่มบนจอ เล่มที่พิมพ์ และหน้าที่เปิดจาก QR
 *
 *   เล่ม → บท → เรื่อง (หนึ่งคำถาม หนึ่งเสียง หนึ่ง QR) → ย่อหน้า → รูป
 *
 * ทำไมต้องมีชั้น "เรื่อง": เดิมมี QR ทุกย่อหน้า ดวงละ 1.2 ซม. เล็กกว่าที่กล้องอ่านสบาย (ควร 2 ซม. ขึ้นไป)
 * และรกจนอ่านไม่ลื่น ย่อหน้าที่ติดกันและมาจากเสียงเดียวกันจึงใช้ QR ดวงเดียว
 */

import type { Chapter, Claim, Clip, Paragraph, Photo } from "./types";
import type { SharedBook } from "./store";

export type Line = { id: string; text: string; startMs: number; endMs: number; photos: Photo[] };

export type Story = {
  id: string;
  /** null = เสียงถูกลบไปแล้ว อ่านได้อย่างเดียว */
  clipId: string | null;
  audioUrl: string | null;
  durationMs: number;
  question: string;
  /** กลับมาเล่าเรื่องเดิมต่อ ไม่ต้องขึ้นหัวและ QR ซ้ำ */
  again: boolean;
  lines: Line[];
};

export type Quote = { text: string; audioUrl: string; startMs: number; endMs: number };
export type BookChapter = { id: string; title: string; quote: Quote | null; stories: Story[] };

export type Book = {
  elderName: string;
  relation: string;
  title: string;
  note: string;
  by: string;
  cover: Photo | null;
  chapters: BookChapter[];
  /** ที่มาของเล่ม ไว้บอกในหน้าท้าย */
  talks: number;
  minutes: number;
  from: string | null;
  to: string | null;
  /** เล่มตัวอย่าง ใช้ไฟล์เสียงทดสอบ — ห้ามบอกว่าเป็นเสียงจริง */
  sample: boolean;
};

/**
 * กันบรรทัดขาดผิดที่: "ๆ" ต้องติดคำที่มันซ้ำ และพจนานุกรมตัดคำของเบราว์เซอร์อ่าน "ต้องเตรียม" เป็น ต้องเต|รี|ยม
 * U+2060 = ตัวเชื่อมที่มองไม่เห็น ห้ามขึ้นบรรทัดใหม่ตรงนั้น
 */
export const glue = (t: string) => t.replace(/ +ๆ/g, "\u00a0ๆ").replaceAll("เตรียม", "เต\u2060รี\u2060ยม");

/** ลำดับชีวิต ไม่ใช่ลำดับที่อัด — งานวิจัยหนังสือชีวิตส่วนใหญ่เรียงตามเวลา และจบด้วยคำสอน */
const LIFE = ["childhood", "olddays", "school", "friends", "work", "love", "parenting", "festival", "recipe", "own", "dreams", "wisdom"];

export function orderChapters<T extends { title: string }>(chapters: T[], topics: { id: string; title: string }[]): T[] {
  const at = (c: T) => {
    const i = LIFE.indexOf(topics.find((t) => t.title === c.title)?.id ?? "own");
    return i < 0 ? LIFE.indexOf("own") : i;
  };
  return [...chapters].sort((a, b) => at(a) - at(b));
}

/** ยาวพอเป็นประโยค สั้นพอเป็นคำพูดเด่นหน้าเปิดบท */
const quotable = (c: Claim) => c.verified && c.quote.length >= 16 && c.quote.length <= 110;

/** คำพูดที่เลือกมาเปิดบทได้: เฉพาะถ้อยคำที่ตรวจแล้วและบทนี้ใช้จริง */
export function quoteChoices(chapter: Pick<Chapter, "paragraphs">, clips: Clip[]): Claim[] {
  const used = new Set(chapter.paragraphs.flatMap((p) => p.claimIds));
  return clips.flatMap((c) => c.claims).filter((c) => used.has(c.id) && quotable(c));
}

/** คำที่ครอบครัว (หรือ AI) เลือกไว้ ถ้าใช้ไม่ได้แล้วเอาประโยคที่ยาวที่สุด */
export function chapterQuote(chapter: Pick<Chapter, "paragraphs" | "quoteId">, clips: Clip[]): Claim | undefined {
  const all = quoteChoices(chapter, clips);
  return all.find((c) => c.id === chapter.quoteId) ?? all.sort((a, b) => b.quote.length - a.quote.length)[0];
}

/** รูปอยู่ใต้ย่อหน้าที่ใช้ถ้อยคำนั้น · เรียบเรียงใหม่แล้วไม่มีย่อหน้าไหนใช้ ก็ยังอยู่กับเรื่องเดิม · undefined = บทนี้ไม่มีเรื่องนั้น */
export function photoHome(paragraphs: Paragraph[], clips: Clip[], photo: Photo): string | undefined {
  const said = new Set(clips.find((c) => c.id === photo.clipId)?.claims.map((c) => c.id));
  const mine = paragraphs.filter((p) => p.claimIds.some((id) => said.has(id)));
  return (mine.find((p) => p.claimIds.includes(photo.claimId ?? "")) ?? mine[0])?.id;
}

function storiesOf(chapter: Chapter, clips: Clip[], photos: Photo[]): Story[] {
  const clipOf = new Map(clips.flatMap((c) => c.claims.map((x) => [x.id, c] as const)));
  const out: Story[] = [];
  for (const p of chapter.paragraphs) {
    const clip = p.claimIds.map((id) => clipOf.get(id)).find(Boolean) ?? null;
    const said = clip ? clip.claims.filter((c) => p.claimIds.includes(c.id)) : [];
    const line: Line = {
      id: p.id,
      text: glue(p.text),
      startMs: said.length ? Math.min(...said.map((c) => c.startMs)) : 0,
      endMs: said.length ? Math.max(...said.map((c) => c.endMs)) : 0,
      photos: [],
    };
    const last = out.at(-1);
    if (last && last.clipId === (clip?.id ?? null)) last.lines.push(line);
    else
      out.push({
        id: `${chapter.id}-${p.id}`,
        clipId: clip?.id ?? null,
        audioUrl: clip?.audioUrl ?? null,
        durationMs: clip?.durationMs ?? 0,
        question: clip?.question ?? "",
        again: Boolean(clip && out.some((s) => s.clipId === clip.id)),
        lines: [line],
      });
  }
  const lines = out.flatMap((x) => x.lines);
  for (const ph of photos) {
    const home = photoHome(chapter.paragraphs, clips, ph);
    lines.find((l) => l.id === home)?.photos.push({ ...ph, caption: glue(ph.caption) });
  }
  return out;
}

export function buildBook(b: SharedBook, topics: { id: string; title: string }[], sample = false): Book {
  const chapters = orderChapters(b.chapters, topics);
  // รูปหนึ่งรูปอยู่ที่เดียวในเล่ม แม้เรื่องนั้นถูกอ้างจากสองบท
  let left = b.photos;
  const built = chapters.map((c): BookChapter => {
    const stories = storiesOf(c, b.clips, left);
    const placed = new Set(stories.flatMap((s) => s.lines.flatMap((l) => l.photos.map((p) => p.id))));
    left = left.filter((p) => !placed.has(p.id));
    const q = chapterQuote(c, b.clips);
    const clip = q && b.clips.find((x) => x.claims.includes(q));
    return {
      id: c.id,
      title: c.title,
      quote: q && clip ? { text: glue(q.quote), audioUrl: clip.audioUrl, startMs: q.startMs, endMs: q.endMs } : null,
      stories,
    };
  });
  const days = b.clips.map((c) => c.createdAt).sort();
  return {
    elderName: b.session?.elderName ?? "ท่าน",
    relation: b.session?.relation ?? "",
    title: b.session?.bookTitle || (built.length === 1 ? built[0].title : "เรื่องที่ท่านเล่าไว้"),
    note: glue(b.session?.bookNote ?? ""),
    by: b.session?.bookBy ?? "",
    cover: b.photos.find((p) => !p.clipId) ?? null,
    chapters: built,
    talks: b.clips.length,
    minutes: Math.max(1, Math.round(b.clips.reduce((n, c) => n + c.durationMs, 0) / 60_000)),
    from: days[0] ?? null,
    to: days.at(-1) ?? null,
    sample,
  };
}

/** ส่วนต้นของรหัสคลิปพอให้ไม่ซ้ำในเล่มเดียว ลิงก์สั้นลง QR จึงหยาบขึ้นและสแกนง่ายขึ้น */
export const shortId = (clipId: string) => (clipId.length > 20 ? clipId.slice(0, 8) : clipId);

export const mmss = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export const thaiNum = (n: number) => String(n).replace(/\d/g, (d) => "๐๑๒๓๔๕๖๗๘๙"[Number(d)]);
