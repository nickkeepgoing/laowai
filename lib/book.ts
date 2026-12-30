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
import { glue, glueEnd } from "./thai.ts";
import { placed, takenOut, type Design } from "./design.ts";

export type Line = {
  /** รหัสย่อหน้าในบท ใช้ตอนแก้ข้อความ */
  id: string;
  /**
   * ชื่อประจำย่อหน้าสำหรับเล่มที่จัดเอง — มาจากถ้อยคำที่อ้าง ไม่ใช่ลำดับในบท
   * เรียบเรียงใหม่แล้ว p1 กลายเป็นคนละเรื่อง กรอบที่จัดไว้ต้องไม่ไปหยิบเรื่องอื่นมาใส่
   */
  ref: string;
  text: string;
  startMs: number;
  endMs: number;
  photos: Photo[];
};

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
  /** รูปที่ใส่เพิ่มในหน้าจัดเล่ม ไม่ได้อยู่กับเรื่องไหน */
  extra: Photo[];
  /** เล่มที่ครอบครัวจัดเอง · null = จัดให้อัตโนมัติ */
  design: Design | null;
  /** ที่มาของเล่ม ไว้บอกในหน้าท้าย */
  talks: number;
  minutes: number;
  from: string | null;
  to: string | null;
  /** เล่มตัวอย่าง ใช้ไฟล์เสียงทดสอบ — ห้ามบอกว่าเป็นเสียงจริง */
  sample: boolean;
};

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

/** ย่อรหัสถ้อยคำที่ย่อหน้าอ้างให้สั้น (djb2) */
const hash = (t: string) => {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

/** รูปปก = ไม่ผูกกับเรื่องไหน · claimId "free" = รูปที่ใส่เพิ่มในหน้าจัดเล่ม */
export const isCover = (p: Pick<Photo, "clipId" | "claimId">) => !p.clipId && !p.claimId;
export const isExtra = (p: Pick<Photo, "clipId" | "claimId">) => !p.clipId && p.claimId === "free";

function storiesOf(chapter: Chapter, clips: Clip[], photos: Photo[]): Story[] {
  const clipOf = new Map(clips.flatMap((c) => c.claims.map((x) => [x.id, c] as const)));
  const out: Story[] = [];
  const twice = new Map<string, number>();
  for (const p of chapter.paragraphs) {
    const h = hash(p.claimIds.join("+"));
    const nth = twice.get(h) ?? 0;
    twice.set(h, nth + 1);
    const clip = p.claimIds.map((id) => clipOf.get(id)).find(Boolean) ?? null;
    const said = clip ? clip.claims.filter((c) => p.claimIds.includes(c.id)) : [];
    const line: Line = {
      id: p.id,
      ref: `${shortId(chapter.id)}.${h}${nth ? `.${nth}` : ""}`,
      text: glueEnd(p.text),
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
    lines.find((l) => l.id === home)?.photos.push({ ...ph, caption: glueEnd(ph.caption) });
  }
  return out;
}

/** ข้อมูลดิบ → เล่ม · all = รวมสิ่งที่เอาออกแล้วด้วย ใช้เฉพาะในหน้าจัดเล่มของเจ้าของ */
export function buildBook(b: SharedBook, topics: { id: string; title: string }[], { sample = false, all = false } = {}): Book {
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
  // เอาออกจากเล่มแล้ว ต้องไม่ไปกับลิงก์ด้วย ไม่ใช่แค่มองไม่เห็นบนหน้ากระดาษ
  const out = !all && b.design ? takenOut(b.design) : () => false;
  const kept = built.flatMap((c) => {
    const stories = c.stories.flatMap((s) => {
      const lines = s.lines.filter((l) => !out(l.ref)).map((l) => ({ ...l, photos: l.photos.filter((p) => !out(`ph:${p.id}`)) }));
      return lines.length ? [{ ...s, lines }] : [];
    });
    if (!stories.length) return [];
    // คำเปิดบทมาจากเสียงของเรื่องที่ถูกเอาออก ก็ต้องออกไปด้วย · เอาแค่คำออก ลายเสียงยังอยู่ได้
    const q = c.quote && stories.some((s) => s.audioUrl === c.quote!.audioUrl) ? c.quote : null;
    return [{ ...c, stories, quote: q && out(`quote:${shortId(c.id)}`) ? { ...q, text: "" } : q }];
  });
  const used = new Set(kept.flatMap((c) => c.stories.map((s) => s.clipId)));
  const clips = b.clips.filter((c) => used.has(c.id));
  const design = b.whole && b.design ? b.design : null;
  const days = clips.map((c) => c.createdAt).sort();
  return {
    elderName: b.session?.elderName ?? "ท่าน",
    relation: b.session?.relation ?? "",
    title: b.session?.bookTitle || (kept.length === 1 ? kept[0].title : "เรื่องที่ท่านเล่าไว้"),
    note: glue(b.session?.bookNote ?? ""),
    by: b.session?.bookBy ?? "",
    cover: out("ph:cover") ? null : (b.photos.find(isCover) ?? null),
    chapters: kept,
    extra: b.photos.filter((p) => isExtra(p) && (all || (design && !out(`ph:${p.id}`)))),
    design: design && { ...design, pages: design.pages.map((p) => ({ ...p, items: all ? p.items : p.items.filter((i) => !i.hide) })) },
    talks: clips.length,
    minutes: Math.max(1, Math.round(clips.reduce((n, c) => n + c.durationMs, 0) / 60_000)),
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

/** ทุกอย่างที่ลงเล่มได้ตอนนี้ — เก็บคู่กับเล่มที่จัดเอง จะได้รู้ว่าอะไรถูกเอาออก อะไรเพิ่งมาใหม่ (lib/design.ts) */
export function everything(b: Book): string[] {
  return [
    ...(b.cover ? ["ph:cover"] : []),
    ...b.extra.map((p) => `ph:${p.id}`),
    ...b.chapters.flatMap((c) => [
      ...(c.quote ? [`quote:${shortId(c.id)}`] : []),
      ...c.stories.flatMap((s) => s.lines.flatMap((l) => [l.ref, ...l.photos.map((p) => `ph:${p.id}`)])),
    ]),
  ];
}

/** ส่วนของเล่มที่เพิ่มมาหลังจัดหน้าครั้งล่าสุด · null = ไม่มี */
export function freshPart(b: Book, d: Design): Book | null {
  const on = placed(d);
  const known = new Set(d.known);
  const isNew = (k: string) => !known.has(k) && !on.has(k);
  const chapters = b.chapters.flatMap((c) => {
    const stories = c.stories.flatMap((s) => {
      const lines = s.lines.flatMap((l) => {
        const photos = l.photos.filter((p) => isNew(`ph:${p.id}`));
        // ย่อหน้าอยู่ในเล่มแล้ว มีแค่รูปที่มาใหม่
        return isNew(l.ref) ? [{ ...l, photos }] : photos.length ? [{ ...l, photos, text: "" }] : [];
      });
      return lines.length ? [{ ...s, lines, question: lines.some((l) => l.text) ? s.question : "" }] : [];
    });
    return stories.length ? [{ ...c, stories }] : [];
  });
  return chapters.length ? { ...b, chapters } : null;
}
