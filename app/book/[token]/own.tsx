"use client";

/**
 * หน้าที่ครอบครัวจัดเอง — ตัวแสดงผลชุดเดียว ใช้ทั้งเครื่องอ่าน ตอนพิมพ์ และในหน้าจัดเล่ม
 *
 * ทุกหน้าวาดที่ขนาด A5 (559×793) เท่ากันเสมอแล้วค่อยย่อทั้งหน้า บรรทัดจึงขึ้นตรงที่เดียวกันทุกจอ
 *
 * จุดเริ่มต้นไม่ใช่หน้าเปล่า: rip() แกะหน้าที่ระบบจัดให้ออกเป็นชิ้น ๆ จากตำแหน่งจริงบนหน้ากระดาษ
 */

import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Pause, Play } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import Wave from "@/components/Wave";
import { Phrases } from "@/components/layout";
import { freshPart, mmss, shortId, type Book, type BookChapter, type Line, type Story } from "@/lib/book";
import { BACKGROUNDS, newId, PAGE_H, PAGE_W, type DesignPage, type Item, type TextItem } from "@/lib/design";
import { bare, glue, glueEnd, WORDS } from "@/lib/thai";
import type { Photo } from "@/lib/types";
import { A5, daysOf, Face, howOf, Measure, paginate, sumOf, Toc, waveCap, type Live, type Metrics, type Mode, type PageOf } from "./pages";

/* ═════════ หาของจริงจากรหัสที่เก็บไว้ ═════════ */

type Found = { line: Line; story: Story; ch: number };
export type Shelf = {
  book: Book;
  lines: Map<string, Found>;
  chapters: Map<string, BookChapter>;
  photos: Map<string, Photo>;
  stories: Map<string, { story: Story; ch: number }>;
};

const shelves = new WeakMap<Book, Shelf>();
export function shelfOf(book: Book): Shelf {
  const have = shelves.get(book);
  if (have) return have;
  const s: Shelf = { book, lines: new Map(), chapters: new Map(), photos: new Map(book.extra.map((p) => [p.id, p])), stories: new Map() };
  if (book.cover) s.photos.set("cover", book.cover);
  book.chapters.forEach((c, ch) => {
    s.chapters.set(shortId(c.id), c);
    for (const story of c.stories) {
      const clip = shortId(story.clipId ?? "");
      if (story.audioUrl && !s.stories.has(clip)) s.stories.set(clip, { story, ch });
      for (const line of story.lines) {
        s.lines.set(line.ref, { line, story, ch });
        for (const p of line.photos) s.photos.set(p.id, p);
      }
    }
  });
  shelves.set(book, s);
  return s;
}

/** แก้คำที่หน้าอ่านทวนแล้วจุดตัดหน้าอาจไปตกกลางคำ เลื่อนมาที่ขอบคำ · สองท่อนใช้จุดเดียวกัน คำจึงไม่หายไม่ซ้ำ */
function snap(t: string, n: number): number {
  if (n >= t.length) return t.length;
  let at = 0;
  for (const s of WORDS.segment(t)) {
    if (s.index > n) break;
    at = s.index;
  }
  return at;
}

/** ย่อหน้าของท่านที่ชิ้นนี้แสดง พร้อมช่วงเวลาในเสียง · null = ย่อหน้านี้ไม่อยู่ในเล่มแล้ว */
export function spanOf(i: Item, shelf: Shelf) {
  const f = i.kind === "text" && i.src?.startsWith("line:") ? shelf.lines.get(i.src.slice(5)) : undefined;
  if (!f || i.kind !== "text") return null;
  const t = bare(f.line.text);
  const a = i.from ? snap(t, i.from) : 0;
  const b = i.to ? snap(t, i.to) : t.length;
  const ms = (n: number) => f.line.startMs + ((f.line.endMs - f.line.startMs) * n) / Math.max(1, t.length);
  return { ...f, text: t.slice(a, b).trim(), last: b === t.length, startMs: ms(a), endMs: ms(b) };
}

/** ข้อความของชิ้นนี้ · null = ต้นทางไม่อยู่แล้ว ไม่ต้องวาด */
export function wordsOf(i: TextItem, shelf: Shelf, mode: Mode, clipUrl: string): string | null {
  const { book } = shelf;
  if (!i.src) return i.text;
  const [kind, id = ""] = i.src.split(/:(.*)/);
  switch (kind) {
    case "line":
      return spanOf(i, shelf)?.text || null;
    case "quote": {
      const t = shelf.chapters.get(id)?.quote?.text;
      return t ? `“${bare(t)}”` : null;
    }
    case "cap":
      return bare(shelf.photos.get(id)?.caption ?? "") || null;
    case "listen": {
      const s = shelf.stories.get(id)?.story;
      return s ? `${mode === "print" ? "สแกนฟังท่านเล่า" : "ฟังท่านเล่า"} ${mmss(s.durationMs)}` : null;
    }
    case "how":
      return howOf(mode);
    default:
      return bare({ name: book.elderName, title: book.title, note: book.note, by: book.by, url: clipUrl.replace(/^https?:\/\//, ""), sum: sumOf(book), days: daysOf(book) }[kind] ?? "") || null;
  }
}

/** ชื่อบทตามที่ครอบครัวพิมพ์ไว้บนหน้าเปิดบท สารบัญจะได้ตรงกัน */
const titleOn = (pages: DesignPage[], c: BookChapter) => {
  const t = pages.flatMap((p) => p.items).find((i) => i.kind === "text" && i.id === `title-${shortId(c.id)}`);
  return (t?.kind === "text" && t.text) || c.title;
};

/* ═════════ วาดหนึ่งชิ้น ═════════ */

export const FONTS = { book: "var(--font-book)", sans: "var(--font-sans)", head: "var(--font-serif)" };

export const textStyle = (i: TextItem): React.CSSProperties => ({
  fontFamily: FONTS[i.font],
  fontSize: i.size,
  fontWeight: i.weight,
  lineHeight: i.lh,
  color: i.color,
  textAlign: i.align,
  textIndent: i.indent,
});

export const boxStyle = (i: Item): React.CSSProperties => ({
  position: "absolute",
  left: i.x,
  top: i.y,
  width: i.w,
  // ข้อความสูงตามเนื้อหา จะได้ไม่มีวันถูกตัดท้าย
  height: i.kind === "text" ? undefined : i.h,
  transform: i.r ? `rotate(${i.r}deg)` : undefined,
});

export type Look = { shelf: Shelf; pages: DesignPage[]; mode: Mode; clipUrl: string; live?: Live; pageId?: string };

/** null = ไม่มีอะไรให้วาด (ต้นทางถูกลบไปแล้ว) */
export function Inside({ item: i, look }: { item: Item; look: Look }): React.ReactNode {
  const { shelf, live, mode, clipUrl } = look;
  switch (i.kind) {
    case "text": {
      const t = wordsOf(i, shelf, mode, clipUrl);
      if (!t) return null;
      const span = spanOf(i, shelf);
      const clipId = span?.story.clipId;
      const can = live && span && clipId;
      const style = textStyle(i);
      if (span)
        return (
          <p
            data-audio={can ? "" : undefined}
            onClick={can ? () => live.play(span.ch, clipId, span.startMs) : undefined}
            className={clsx("own-t own-t--line", can && "bk-p--can", live && live.key === `${look.pageId}/${i.id}` && "bk-p--on")}
            style={style}
          >
            {span.last ? glueEnd(t) : glue(t)}
          </p>
        );
      // คำจากครอบครัวเป็นความเรียงเหมือนเนื้อเรื่อง เรียงเต็มบรรทัด ไม่เฉลี่ยแบบหัวข้อ
      if (i.src === "note")
        return (
          <p className="own-t own-t--line" style={style}>
            {glue(t)}
          </p>
        );
      return (
        <p className={clsx("own-t", i.src === "url" && "break-all")} style={style}>
          {t.split("\n").map((l, n) => (
            <span key={n}>
              {n > 0 && "\n"}
              <Phrases>{l}</Phrases>
            </span>
          ))}
        </p>
      );
    }
    case "photo": {
      const p = shelf.photos.get(i.photo);
      return (
        p && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.url} alt={p.caption || "รูปในเล่ม"} draggable={false} className="own-img" style={{ objectPosition: `${i.fx}% ${i.fy}%`, borderRadius: i.round }} />
        )
      );
    }
    case "listen": {
      const whole = i.clip === "book" || i.clip === "qr";
      const s = shelf.stories.get(i.clip);
      if (!whole && !s) return null;
      if (mode === "print" || i.clip === "qr")
        return <QRCodeSVG value={whole ? clipUrl : `${clipUrl}?c=${i.clip}`} level="M" marginSize={0} fgColor="#1d160d" className="block h-full w-full" />;
      const go = whole ? shelf.stories.values().next().value : s;
            // รูปย่อและหน้าจัดเล่มกดฟังไม่ได้ จึงเป็นแค่ภาพของปุ่ม
      if (!live)
        return (
          <span className="own-play bk-play">
            <Play size={24} fill="currentColor" className="ml-1" />
          </span>
        );
      const on = !whole && live.clipId === s!.story.clipId;
      return (
        <button
          type="button"
          onClick={() => go && live.play(go.ch, go.story.clipId!, 0)}
          aria-label={whole ? "ฟังท่านเล่าตั้งแต่ต้น" : `${on ? "หยุด" : "ฟังท่านเล่า"}: ${s!.story.question}`}
          className="own-play bk-play"
        >
          {on ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
        </button>
      );
    }
    case "wave": {
      const q = shelf.chapters.get(i.ch)?.quote;
      return (
        q && (
          <div className="own-wave" style={{ color: i.color }}>
            <Wave of={q} n={i.w > 380 ? 96 : 60} style={{ height: "100%" }} />
            {/* ลายเสียงกว้างเต็มกระดาษได้ แต่คำข้างใต้ต้องอยู่ในขอบ */}
            {i.cap && <p style={{ paddingLeft: Math.max(0, A5.padX - i.x) }}>{waveCap(shelf.book)}</p>}
          </div>
        )
      );
    }
    case "shape":
      return <div className="h-full w-full" style={{ background: i.color, borderRadius: i.round }} />;
    case "toc": {
      const rows = shelf.book.chapters
        .map((c) => ({ c, title: titleOn(look.pages, c), at: look.pages.findIndex((p) => p.ch === shortId(c.id)) }))
        .filter((r) => r.at >= 0)
        .sort((a, b) => a.at - b.at);
      return <Toc rows={rows} jump={live?.jump} />;
    }
    case "lines":
      return <div className="bk-lines !mt-0 h-full" />;
    case "spine":
      return <span className="bk-cover__spine !w-full" />;
  }
}

/** แก้คำที่หน้าอ่านทวนให้ยาวขึ้นหลังจัดหน้าไปแล้ว: ย่อตัวอักษรให้พอดีหน้า ดีกว่าให้คำของท่านตกขอบกระดาษหายไป */
function Fitted({ item, look }: { item: TextItem; look: Look }) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const room = PAGE_H - 24 - item.y;
    const over = ref.current!.offsetHeight / room;
    if (over > 1 && room > 40 && k > 0.6) setK(k * Math.max(0.85, 1 / Math.sqrt(over) - 0.01));
  }, [item, look, k]);
  return (
    <div ref={ref} style={boxStyle(item)}>
      <Inside item={k < 1 ? { ...item, size: item.size * k } : item} look={look} />
    </div>
  );
}

export const paperOf = (p: DesignPage) => ({ className: clsx("pg own", p.bg === "cloth" && "own--cloth"), style: { width: PAGE_W, height: PAGE_H, background: BACKGROUNDS[p.bg].css || undefined } });

export function Folio({ page, no }: { page: DesignPage; no: number }) {
  return page.folio ? (
    <p className={clsx("bk-folio", no % 2 ? "bk-folio--l" : "bk-folio--r")} style={{ left: A5.padX, right: A5.padX }}>
      <b>{no}</b>
    </p>
  ) : null;
}

/** หน้าทั้งหน้าสำหรับอ่าน พิมพ์ และรูปย่อ */
export const OwnPage = memo(function OwnPage({
  page,
  no,
  book,
  pages,
  mode,
  clipUrl,
  live,
  k,
}: {
  page: DesignPage;
  no: number;
  book: Book;
  pages: PageOf[] | DesignPage[];
  mode: Mode;
  clipUrl: string;
  live?: Live;
  k: number;
}) {
  const paper = paperOf(page);
  const look: Look = { shelf: shelfOf(book), pages: pages.flatMap((p) => ("kind" in p ? (p.kind === "own" ? [p.own] : []) : [p])), mode, clipUrl, live, pageId: page.id };
  return (
    <div style={{ width: PAGE_W * k, height: PAGE_H * k, overflow: "hidden" }}>
      <div className={paper.className} style={{ ...paper.style, transform: k === 1 ? undefined : `scale(${k})`, transformOrigin: "0 0" }}>
        {page.items.map((i) =>
          i.hide ? null : i.kind === "text" && i.src?.startsWith("line:") && !i.r ? (
            <Fitted key={i.id} item={i} look={look} />
          ) : (
            <div key={i.id} style={boxStyle(i)}>
              <Inside item={i} look={look} />
            </div>
          ),
        )}
        <Folio page={page} no={no} />
      </div>
    </div>
  );
});

/* ═════════ แกะหน้าที่ระบบจัดให้ ออกเป็นชิ้น ═════════ */

const hexOf = (css: string) => {
  const [r, g, b] = (css.match(/[\d.]+/g) ?? ["36", "29", "20"]).map(Number);
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
};
const fontOf = (css: string): TextItem["font"] => (/trirong/i.test(css) ? "book" : /anuphan/i.test(css) ? "head" : "sans");
const r1 = (n: number) => Math.round(n * 10) / 10;

function rip(box: HTMLElement, pages: PageOf[], book: Book): DesignPage[] {
  return pages.map((p, n) => {
    const root = box.children[n] as HTMLElement;
    const o = root.getBoundingClientRect();
    const items: Item[] = [];
    for (const el of root.querySelectorAll<HTMLElement>("[data-i],[data-rule]")) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const at = { id: newId(), x: r1(r.left - o.left), y: r1(r.top - o.top), w: r1(r.width), h: r1(r.height) };
      const side = el.dataset.rule;
      if (side) items.push({ ...at, id: newId(), y: side === "top" ? at.y : r1(at.y + at.h - 1), h: 1, kind: "shape", color: hexOf(side === "top" ? cs.borderTopColor : cs.borderBottomColor) });
      if (!el.dataset.i) continue;
      const d = JSON.parse(el.dataset.i);
      if (d.kind === "text") {
        const size = parseFloat(cs.fontSize);
        const line = d.src?.startsWith("line:");
        items.push({
          ...at,
          // เผื่อเศษพิกเซล ข้อความสั้นที่กว้างพอดีตัวจะได้ไม่ตกบรรทัด
          w: line ? at.w : Math.ceil(at.w) + 1,
          text: d.src ? "" : bare(el.textContent ?? "").trim(),
          font: fontOf(cs.fontFamily),
          size: r1(size),
          weight: Number(cs.fontWeight) || 400,
          lh: Math.round((parseFloat(cs.lineHeight) / size) * 1000) / 1000 || 1.5,
          color: hexOf(cs.color),
          align: cs.textAlign === "center" || cs.textAlign === "right" ? cs.textAlign : "left",
          ...(parseFloat(cs.textIndent) ? { indent: r1(parseFloat(cs.textIndent)) } : {}),
          ...d,
        });
      } else items.push({ ...at, ...(d.kind === "wave" ? { color: hexOf(cs.color) } : d.kind === "shape" ? { color: hexOf(cs.backgroundColor) } : {}), ...d });
    }
    const ends = p.kind === "cover" || p.kind === "back";
    return {
      id: newId(),
      bg: p.kind === "back" || (p.kind === "cover" && !book.cover) ? "cloth" : p.kind === "cover" ? "cream" : "paper",
      ...("ch" in p ? { ch: shortId(book.chapters[p.ch].id) } : {}),
      ...(ends ? {} : { folio: true }),
      items,
    };
  });
}

/** วัดแล้วตัดหน้า · ตัดใหม่เมื่อขนาดเปลี่ยน และเมื่อฟอนต์หนังสือโหลดเสร็จ (ความสูงบรรทัดของฟอนต์สำรองไม่เท่ากัน) */
export function usePages(book: Book, m: Metrics) {
  const ref = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<PageOf[] | null>(null);
  const [fonts, setFonts] = useState(0);
  useEffect(() => {
    void document.fonts.ready.then(() => setFonts(1));
  }, []);
  useLayoutEffect(() => {
    if (ref.current) setPages(paginate(book, m, ref.current));
  }, [book, m, fonts]);
  return [pages, ref, fonts] as const;
}

/** จัดหน้าให้อัตโนมัตินอกจอ แล้วแกะออกเป็นชิ้น · book ต้องเป็นตัวเดิมทุก render ไม่งั้นเริ่มใหม่ไม่จบ */
export function Ripper({ book, done }: { book: Book; done: (pages: DesignPage[]) => void }) {
  const [pages, measure, fonts] = usePages(book, A5);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // รอฟอนต์และการตัดหน้ารอบสุดท้ายก่อน ไม่งั้นได้ตำแหน่งของฟอนต์สำรอง
    if (!pages || !fonts) return;
    const t = requestAnimationFrame(() => box.current && done(rip(box.current, pages, book)));
    return () => cancelAnimationFrame(t);
  }, [pages, fonts, book, done]);
  return (
    <div className="own-rip" aria-hidden>
      <Measure ref={measure} book={book} m={A5} mode="print" />
      <div ref={box}>
        {pages?.map((p, i) => (
          <div key={i} style={{ width: PAGE_W, height: PAGE_H }}>
            <Face page={p} no={i} book={book} pages={pages} m={A5} mode="print" clipUrl="x" twoUp />
          </div>
        ))}
      </div>
    </div>
  );
}

/** ต่อหน้าของสิ่งที่เพิ่งมาใหม่เข้าไปในเล่มที่จัดไว้: บทเดิมต่อท้ายบท บทใหม่ต่อจากบทที่มาก่อนตามลำดับชีวิต */
function merge(old: DesignPage[], fresh: DesignPage[], book: Book): DesignPage[] {
  const out = [...old];
  const had = new Set(old.map((p) => p.ch));
  const order = book.chapters.map((c) => shortId(c.id));
  const opened = new Set<string>();
  for (const p of fresh) {
    if (!p.ch) continue;
    // หน้าแรกของแต่ละบทคือหน้าเปิดบท บทที่มีอยู่แล้วไม่ต้องเปิดซ้ำ
    if (!opened.has(p.ch)) {
      opened.add(p.ch);
      if (had.has(p.ch)) continue;
    }
    let at = -1;
    for (let i = order.indexOf(p.ch); i >= 0 && at < 0; i--) at = out.findLastIndex((q) => q.ch === order[i]);
    if (at < 0) at = out.findIndex((q) => q.ch) - 1;
    if (at < 0) at = Math.max(0, out.length - 2);
    out.splice(at + 1, 0, p);
  }
  return out;
}

/**
 * หน้าทั้งเล่มเป็นชิ้น ๆ พร้อมใช้ · จัดไว้แล้ว = ของเดิมบวกหน้าใหม่ · ยังไม่เคยจัด = แกะจากที่ระบบจัดให้
 * ต้องวาง node ไว้ที่ไหนสักแห่งในหน้า มันคือกล่องวัดที่มองไม่เห็น และหายไปเองเมื่อเสร็จ
 */
export function useOwnPages(book: Book, on: boolean): [DesignPage[] | null, React.ReactNode] {
  const [part] = useState(() => (book.design ? freshPart(book, book.design) : book));
  const [pages, setPages] = useState<DesignPage[] | null>(() => (part ? null : book.design!.pages));
  const [done] = useState(() => (made: DesignPage[]) => setPages(book.design ? merge(book.design.pages, made, book) : made));
  return [pages, on && part && !pages ? <Ripper key="rip" book={part} done={done} /> : null];
}
