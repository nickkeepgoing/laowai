"use client";

/** แผงเครื่องมือของหน้าจัดเล่ม: เพิ่มของ · แต่งชิ้นที่เลือก · ลำดับชั้น */

import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  AudioLines,
  Bold,
  Copy,
  Eye,
  EyeOff,
  Heading,
  ImagePlus,
  List,
  Loader2,
  Lock,
  LockOpen,
  Minus,
  Move,
  Pencil,
  Play,
  Plus,
  Square,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import { FONTS, shelfOf, wordsOf, type Look } from "@/app/book/[token]/own";
import { A5 } from "@/app/book/[token]/pages";
import { Phrases } from "@/components/layout";
import { everything, type Book } from "@/lib/book";
import { BACKGROUNDS, newId, PAGE_H, PAGE_W, placed, type Background, type DesignPage, type FontKey, type Item, type TextItem } from "@/lib/design";
import { bare } from "@/lib/thai";
import type { Photo } from "@/lib/types";
import { isVoice } from "./Canvas";

const COLORS = ["#241d14", "#574634", "#6d4c10", "#8f6415", "#cf9f45", "#e0cda6", "#fbefd2", "#ffffff", "#9a3b2e", "#c98a7a", "#2f5d50", "#27354f"];
const FONT_NAMES: [FontKey, string][] = [
  ["book", "แบบหนังสือ"],
  ["head", "แบบหัวเรื่อง"],
  ["sans", "แบบเรียบ"],
];

const chip =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-paper-400 bg-paper-50 px-3 text-[16px] font-medium text-earth-900 transition hover:border-gold-500 hover:bg-gold-200/50 disabled:cursor-not-allowed disabled:opacity-35 aria-pressed:border-gold-500 aria-pressed:bg-gold-200";
const Row = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">
    <span className="w-24 shrink-0 text-earth-700">{name}</span>
    <div className="flex flex-wrap items-center gap-1.5">{children}</div>
  </div>
);
const selectClass = "h-11 max-w-full min-w-0 rounded-xl border border-paper-400 bg-paper-50 px-3 text-[16px] text-earth-900";

export function nameOf(i: Item, look: Look): string {
  switch (i.kind) {
    case "text":
      return (wordsOf(i, look.shelf, look.mode, look.clipUrl) ?? "ข้อความที่ไม่อยู่ในเล่มแล้ว").replace(/\s+/g, " ").slice(0, 60);
    case "photo":
      return i.photo === "cover" ? "รูปหน้าปก" : bare(look.shelf.photos.get(i.photo)?.caption ?? "") || "รูป";
    case "listen":
      return `ปุ่มฟัง ${bare(look.shelf.stories.get(i.clip)?.story.question ?? "ทั้งเล่ม")}`;
    case "wave":
      return "ลายเสียง";
    case "shape":
      return i.h < 6 || i.w < 6 ? "เส้น" : "กรอบสี";
    case "toc":
      return "สารบัญ";
    case "lines":
      return "เส้นบรรทัดไว้เขียน";
    case "spine":
      return "สันปก";
  }
}

export type Tools = {
  page: DesignPage;
  pages: DesignPage[];
  look: Look;
  book: Book;
  sel: string[];
  setSel: (ids: string[]) => void;
  commit: (items: Item[]) => void;
  /** วางชิ้นใหม่ลงหน้านี้แล้วเลือกไว้ */
  add: (item: Item, typing?: boolean) => void;
  setPage: (patch: Partial<DesignPage>) => void;
  remove: () => void;
  copy: () => void;
  moveTo: (pageId: string) => void;
  order: (by: 1 | -1) => void;
  edit: (id: string) => void;
  crop: string | null;
  setCrop: (id: string | null) => void;
  upload: (file: File) => Promise<Photo | null>;
  dropPhoto: (p: Photo) => void;
  uploading: boolean;
  reset: () => void;
  auto: boolean;
  sizes: Record<string, number>;
};

const middle = (w: number, h: number) => ({ id: newId(), x: (PAGE_W - w) / 2, y: (PAGE_H - h) / 2, w, h });
const words = (text: string, size: number, more: Partial<TextItem> = {}): TextItem => ({
  ...middle(PAGE_W - A5.padX * 2, size * 1.8),
  kind: "text",
  text,
  font: "book",
  size,
  weight: 400,
  lh: 1.7,
  color: "#241d14",
  align: "left",
  ...more,
});

/* ═════════ เพิ่ม ═════════ */

export function AddPanel({ t }: { t: Tools }) {
  const [photos, setPhotos] = useState(false);
  const { shelf } = t.look;
  const story = shelf.stories.keys().next().value;
  const chapter = [...shelf.chapters].find(([, c]) => c.quote)?.[0];
  const on = placed({ v: 1, pages: t.pages, known: [] });
  const gone = everything(t.book).filter((k) => !on.has(k) && !k.startsWith("ph:"));
  const add = "flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-2xl border border-paper-400 bg-paper-50 px-1 text-[15px] font-medium text-earth-900 transition hover:border-gold-500 hover:bg-gold-200/50 aria-expanded:border-gold-500 aria-expanded:bg-gold-200";
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-4 gap-2 lg:grid-cols-3">
        <button type="button" className={add} onClick={() => t.add(words("พิมพ์ข้อความ", 19), true)}>
          <Type size={22} className="text-gold-600" /> ข้อความ
        </button>
        <button type="button" className={add} onClick={() => t.add(words("หัวเรื่อง", 38, { weight: 600, lh: 1.4 }), true)}>
          <Heading size={22} className="text-gold-600" /> หัวเรื่อง
        </button>
        <button type="button" className={add} aria-expanded={photos} onClick={() => setPhotos(!photos)}>
          <ImagePlus size={22} className="text-gold-600" /> รูป
        </button>
        <button type="button" className={add} onClick={() => t.add({ ...middle(240, 2), kind: "shape", color: "#cf9f45" })}>
          <Minus size={22} className="text-gold-600" /> เส้น
        </button>
        <button type="button" className={add} onClick={() => t.add({ ...middle(260, 180), kind: "shape", color: "#fbefd2", round: 14 })}>
          <Square size={22} className="text-gold-600" /> กรอบสี
        </button>
        {story && (
          <button type="button" className={add} onClick={() => t.add({ ...middle(92, 92), kind: "listen", clip: story })}>
            <Play size={22} className="text-gold-600" /> ปุ่มฟัง
          </button>
        )}
        {chapter && (
          <button type="button" className={add} onClick={() => t.add({ ...middle(320, 80), kind: "wave", ch: chapter, color: "#cf9f45" })}>
            <AudioLines size={22} className="text-gold-600" /> ลายเสียง
          </button>
        )}
        {!t.pages.some((p) => p.items.some((i) => i.kind === "toc")) && (
          <button type="button" className={add} onClick={() => t.add({ ...middle(PAGE_W - A5.padX * 2, 300), y: 120, kind: "toc" })}>
            <List size={22} className="text-gold-600" /> สารบัญ
          </button>
        )}
      </div>

      {photos && <Photos t={t} pick={(p, id) => t.add(framed(p, id))} on={on} />}

      {gone.length > 0 && (
        <section>
          <h3 className="font-semibold text-earth-900">คำของท่านที่เอาออกไป</h3>
          <p className="mt-0.5 text-earth-700">
            <Phrases>ไม่ขึ้นในเล่มแล้ว แต่เสียงของเรื่องนั้นยังอยู่ครบ</Phrases>
          </p>
          <ul className="mt-2 divide-y divide-paper-300 border-y border-paper-300">
            {gone.map((k) => {
              const quote = k.startsWith("quote:");
              const item = words("", quote ? 30 : A5.fs, { src: quote ? k : `line:${k}`, lh: quote ? 1.8 : 1.9, y: 160 });
              return (
                <li key={k} className="flex items-center gap-2 py-1.5">
                  <span className="min-w-0 flex-1 truncate">{nameOf(item, t.look)}</span>
                  <button type="button" className={chip} onClick={() => t.add(item)}>
                    <Undo2 size={17} /> ใส่กลับ
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

/** กรอบเท่าสัดส่วนรูป ไม่เกินครึ่งหน้า */
function framed(p: Photo, id: string): Item {
  const s = Math.min(320 / p.w, 380 / p.h);
  return { ...middle(p.w * s, p.h * s), kind: "photo", photo: id, fx: 50, fy: 50 };
}

function Photos({ t, pick, on }: { t: Tools; pick: (p: Photo, id: string) => void; on?: Set<string> }) {
  const all = [...shelfOf(t.book).photos];
  return (
    <div className="grid grid-cols-4 gap-2 lg:grid-cols-3">
      <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-gold-400 bg-gold-200/30 px-1 text-center text-[15px] font-medium text-earth-900 focus-within:ring-4 focus-within:ring-gold-200 hover:bg-gold-200/60">
        {t.uploading ? <Loader2 size={22} className="animate-spin" /> : <Plus size={22} className="text-gold-600" />}
        จากเครื่อง
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={t.uploading}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            const p = f && (await t.upload(f));
            if (p) pick(p, p.id);
          }}
        />
      </label>
      {all.map(([id, p]) => {
        const unused = on && !on.has(`ph:${id}`);
        return (
          <div key={id} className="relative">
            <button type="button" onClick={() => pick(p, id)} aria-label={`ใส่รูป ${bare(p.caption) || "ไม่มีคำบรรยาย"}`} className="block aspect-square w-full overflow-hidden rounded-2xl border border-paper-400 hover:border-gold-500">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" loading="lazy" className="h-full w-full object-cover" />
              {unused && <span className="absolute inset-x-0 bottom-0 rounded-b-2xl bg-paper-50/90 py-0.5 text-center text-[13px] text-earth-800">ไม่ได้ใช้</span>}
            </button>
            {unused && t.book.extra.includes(p) && (
              <button type="button" onClick={() => t.dropPhoto(p)} aria-label="ลบรูปนี้ทิ้งถาวร" className="absolute top-1 right-1 grid h-9 w-9 place-items-center rounded-full bg-paper-50 text-red-700 shadow">
                <Trash2 size={16} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ═════════ แต่ง ═════════ */

export function StylePanel({ t }: { t: Tools }) {
  const items = t.page.items.filter((i) => t.sel.includes(i.id));
  if (!items.length) return <PagePanel t={t} />;
  const one = items.length === 1 ? items[0] : null;
  const patch = (p: Partial<Item>) => t.commit(t.page.items.map((i) => (t.sel.includes(i.id) ? ({ ...i, ...p } as Item) : i)));
  const locked = items.every((i) => i.lock);
  return (
    <div className="space-y-4">
      <p className="truncate font-semibold text-earth-900">{one ? nameOf(one, t.look) : `เลือกอยู่ ${items.length} ชิ้น`}</p>
      {one?.kind === "text" && <TextTools key={one.id} i={one} t={t} patch={patch} />}
      {one?.kind === "photo" && <PhotoTools key={one.id} i={one} t={t} patch={patch} />}
      {one?.kind === "listen" && (
        <>
          <select aria-label="เล่าเรื่องไหน" className={clsx(selectClass, "w-full")} value={one.clip} onChange={(e) => patch({ clip: e.target.value })}>
            <option value="book">ทั้งเล่ม</option>
            <option value="qr">ทั้งเล่ม แสดงเป็น QR เสมอ</option>
            {[...t.look.shelf.stories].map(([id, s]) => (
              <option key={id} value={id}>
                {bare(s.story.question)}
              </option>
            ))}
          </select>
          <p className="text-earth-700">
            <Phrases>ตอนพิมพ์ ปุ่มนี้จะเป็น QR ให้สแกนฟัง</Phrases>
          </p>
        </>
      )}
      {one?.kind === "wave" && (
        <>
          <select aria-label="เสียงจากบทไหน" className={clsx(selectClass, "w-full")} value={one.ch} onChange={(e) => patch({ ch: e.target.value })}>
            {[...t.look.shelf.chapters].map(([id, c]) => c.quote && (
              <option key={id} value={id}>
                {c.title}
              </option>
            ))}
          </select>
          <Colors value={one.color} pick={(color) => patch({ color })} />
          <button type="button" className={chip} aria-pressed={one.cap === true} onClick={() => patch({ cap: !one.cap })}>
            คำใต้ลายเสียง
          </button>
        </>
      )}
      {one?.kind === "shape" && (
        <>
          <Colors value={one.color} pick={(color) => patch({ color })} />
          {one.h > 20 && one.w > 20 && <Round value={one.round ?? 0} max={Math.round(Math.min(one.w, one.h) / 2)} pick={(round) => patch({ round })} />}
        </>
      )}

      <div className="grid grid-cols-5 gap-1.5 border-t border-paper-300 pt-4">
        {(
          [
            [ArrowUp, "ขึ้นหน้า", () => t.order(1)],
            [ArrowDown, "ลงหลัง", () => t.order(-1)],
            [Copy, "ทำซ้ำ", t.copy],
            [locked ? Lock : LockOpen, locked ? "ปลดล็อก" : "ล็อก", () => patch({ lock: locked ? undefined : true })],
            [Trash2, "เอาออก", t.remove],
          ] as const
        ).map(([Icon, name, go]) => (
          <button key={name} type="button" onClick={go} className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl border border-paper-400 bg-paper-50 text-[14px] font-medium text-earth-900 transition hover:border-gold-500 hover:bg-gold-200/50">
            <Icon size={19} className={name === "เอาออก" ? "text-red-700" : "text-gold-600"} /> {name}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2">
        <span className="text-earth-700">ย้ายไปหน้า</span>
        <select className={selectClass} value={t.page.id} onChange={(e) => t.moveTo(e.target.value)}>
          {t.pages.map((p, n) => (
            <option key={p.id} value={p.id}>
              {n === 0 ? "ปก" : n === t.pages.length - 1 ? "ปกหลัง" : n}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function TextTools({ i, t, patch }: { i: TextItem; t: Tools; patch: (p: Partial<Item>) => void }) {
  const voice = isVoice(i);
  const ch = voice ? (i.src!.startsWith("line:") ? t.book.chapters[t.look.shelf.lines.get(i.src!.slice(5))?.ch ?? -1] : t.look.shelf.chapters.get(i.src!.slice(6))) : undefined;
  const over = i.y + (t.sizes[i.id] ?? i.h) > PAGE_H + 2;
  const size = (d: number) => patch({ size: Math.min(160, Math.max(8, Math.round(i.size + d))) });
  return (
    <>
      {over && <p className="rounded-xl bg-warn-200/50 px-3 py-2 text-warn-900">ยาวเลยขอบกระดาษ ลดขนาดหรือย้ายขึ้น</p>}
      {voice ? (
        ch && (
          <Link href={`/review/${ch.id}`} className={clsx(chip, "w-full")}>
            <Pencil size={17} /> คำของท่าน แก้ที่หน้าอ่านทวน
          </Link>
        )
      ) : (
        <button type="button" className={clsx(chip, "w-full")} onClick={() => t.edit(i.id)} disabled={i.lock}>
          <Pencil size={17} /> แก้ข้อความ
        </button>
      )}
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="แบบตัวอักษร">
        {FONT_NAMES.map(([f, name]) => (
          <button key={f} type="button" className={clsx(chip, "!px-1 !text-[15px]")} aria-pressed={i.font === f} onClick={() => patch({ font: f })} style={{ fontFamily: FONTS[f] }}>
            {name}
          </button>
        ))}
      </div>
      <Row name="ขนาด">
        <button type="button" className={clsx(chip, "w-11 !px-0")} aria-label="เล็กลง" onClick={() => size(-1)}>
          <Minus size={18} />
        </button>
        <span className="w-9 text-center tabular-nums">{Math.round(i.size)}</span>
        <button type="button" className={clsx(chip, "w-11 !px-0")} aria-label="ใหญ่ขึ้น" onClick={() => size(1)}>
          <Plus size={18} />
        </button>
        <button type="button" className={clsx(chip, "w-11 !px-0")} aria-label="ตัวหนา" aria-pressed={i.weight >= 600} onClick={() => patch({ weight: i.weight >= 600 ? 400 : 600 })}>
          <Bold size={18} />
        </button>
      </Row>
      <Row name="แนว">
        {(
          [
            ["left", "ชิดซ้าย", AlignLeft],
            ["center", "กลาง", AlignCenter],
            ["right", "ชิดขวา", AlignRight],
          ] as const
        ).map(([a, name, Icon]) => (
          <button key={a} type="button" className={clsx(chip, "w-11 !px-0")} aria-label={name} aria-pressed={i.align === a} onClick={() => patch({ align: a, ...(a === "left" ? {} : { indent: undefined }) })}>
            <Icon size={18} />
          </button>
        ))}
      </Row>
      <Row name="ระยะบรรทัด">
        <button type="button" className={clsx(chip, "w-11 !px-0")} aria-label="ชิดขึ้น" onClick={() => patch({ lh: Math.max(1, Math.round((i.lh - 0.1) * 10) / 10) })}>
          <Minus size={18} />
        </button>
        <span className="w-9 text-center tabular-nums">{i.lh.toFixed(1)}</span>
        <button type="button" className={clsx(chip, "w-11 !px-0")} aria-label="ห่างขึ้น" onClick={() => patch({ lh: Math.min(3, Math.round((i.lh + 0.1) * 10) / 10) })}>
          <Plus size={18} />
        </button>
      </Row>
      <Colors value={i.color} pick={(color) => patch({ color })} />
    </>
  );
}

function PhotoTools({ i, t, patch }: { i: Item & { kind: "photo" }; t: Tools; patch: (p: Partial<Item>) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" className={chip} aria-expanded={open} onClick={() => setOpen(!open)}>
          <ImagePlus size={18} /> เปลี่ยนรูป
        </button>
        <button type="button" className={chip} aria-pressed={t.crop === i.id} disabled={i.lock} onClick={() => t.setCrop(t.crop === i.id ? null : i.id)}>
          <Move size={18} /> เลื่อนในกรอบ
        </button>
      </div>
      {open && (
        <Photos
          t={t}
          pick={(_, id) => {
            patch({ photo: id, fx: 50, fy: 50 });
            setOpen(false);
          }}
        />
      )}
      <Round value={i.round ?? 0} max={Math.round(Math.min(i.w, i.h) / 2)} pick={(round) => patch({ round })} />
    </>
  );
}

function Round({ value, max, pick }: { value: number; max: number; pick: (n: number) => void }) {
  return (
    <Row name="มุมโค้ง">
      {(
        [
          ["เหลี่ยม", 0],
          ["มน", Math.min(16, max)],
          ["โค้งสุด", max],
        ] as const
      ).map(([name, n]) => (
        <button key={name} type="button" className={chip} aria-pressed={Math.min(value, max) === n} onClick={() => pick(n)}>
          {name}
        </button>
      ))}
    </Row>
  );
}

function Colors({ value, pick }: { value: string; pick: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="สี">
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`สี ${c}`}
          aria-pressed={value === c}
          onClick={() => pick(c)}
          className="h-9 w-9 rounded-full border border-paper-400 ring-offset-2 ring-offset-paper-50 aria-pressed:ring-2 aria-pressed:ring-gold-500"
          style={{ background: c }}
        />
      ))}
      <label className="relative grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-dashed border-earth-500 text-earth-700 focus-within:ring-2 focus-within:ring-gold-500">
        <Plus size={16} aria-hidden />
        <input type="color" aria-label="สีอื่น" value={value} onChange={(e) => pick(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

function PagePanel({ t }: { t: Tools }) {
  return (
    <div className="space-y-4">
      <p className="font-semibold text-earth-900">พื้นของหน้านี้</p>
      <div className="grid grid-cols-4 gap-2">
        {(Object.keys(BACKGROUNDS) as Background[]).map((b) => (
          <button key={b} type="button" aria-pressed={t.page.bg === b} onClick={() => t.setPage({ bg: b })} className="group text-[14px] text-earth-800">
            <span
              className={clsx("mb-1 block h-12 rounded-xl border border-paper-400 group-hover:border-gold-500 group-aria-pressed:border-2 group-aria-pressed:border-gold-500", b === "cloth" && "own--cloth")}
              style={{ background: BACKGROUNDS[b].css || (b === "paper" ? "#fffdf8" : undefined) }}
            />
            {BACKGROUNDS[b].name}
          </button>
        ))}
      </div>
      <button type="button" className={chip} aria-pressed={t.page.folio === true} onClick={() => t.setPage({ folio: !t.page.folio })}>
        แสดงเลขหน้า
      </button>
      {!t.auto && (
        <button type="button" onClick={t.reset} className="flex min-h-11 items-center gap-2 border-t border-paper-300 pt-3 font-medium text-earth-800 underline underline-offset-4">
          <Undo2 size={18} className="text-gold-600" /> กลับไปแบบที่ระบบจัดให้ทั้งเล่ม
        </button>
      )}
    </div>
  );
}

/* ═════════ เลเยอร์ ═════════ */

const ICONS = { text: Type, photo: ImagePlus, listen: Play, wave: AudioLines, shape: Square, toc: List, lines: Minus, spine: Square };

export function LayersPanel({ t }: { t: Tools }) {
  const [held, setHeld] = useState<string | null>(null);
  const set = (id: string, p: Partial<Item>) => t.commit(t.page.items.map((i) => (i.id === id ? ({ ...i, ...p } as Item) : i)));
  /** ลากแถวหนึ่งไปวางบนอีกแถว = ไปอยู่ชั้นนั้น */
  const drop = (on: string) => {
    if (!held || held === on) return;
    const from = t.page.items.findIndex((i) => i.id === held);
    const to = t.page.items.findIndex((i) => i.id === on);
    const next = [...t.page.items];
    next.splice(to, 0, ...next.splice(from, 1));
    t.commit(next);
  };
  if (!t.page.items.length) return <p className="text-earth-700">หน้านี้ยังว่างอยู่</p>;
  return (
    <ul className="-mx-2" aria-label="ชั้นบนสุดอยู่บนสุด">
      {[...t.page.items].reverse().map((i) => {
        const Icon = ICONS[i.kind];
        const on = t.sel.includes(i.id);
        const name = nameOf(i, t.look);
        return (
          <li
            key={i.id}
            draggable
            onDragStart={() => setHeld(i.id)}
            onDragEnd={() => setHeld(null)}
            onDragOver={(e) => held && e.preventDefault()}
            onDrop={() => drop(i.id)}
            className={clsx("flex items-center gap-1 rounded-xl pl-2", on && "bg-gold-200/70", held === i.id && "opacity-40")}
          >
            <button
              type="button"
              aria-pressed={on}
              onClick={(e) => t.setSel(e.shiftKey || e.ctrlKey || e.metaKey ? (on ? t.sel.filter((s) => s !== i.id) : [...t.sel, i.id]) : [i.id])}
              className={clsx("flex min-h-12 min-w-0 flex-1 items-center gap-2.5 text-left", i.hide && "opacity-45")}
            >
              <Icon size={18} className="shrink-0 text-gold-600" />
              <span className="truncate">{name}</span>
            </button>
            <button type="button" aria-label={i.hide ? `แสดง ${name}` : `ซ่อน ${name}`} onClick={() => set(i.id, { hide: i.hide ? undefined : true })} className="grid h-11 w-10 place-items-center rounded-lg text-earth-700 hover:bg-paper-200">
              {i.hide ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <button type="button" aria-label={i.lock ? `ปลดล็อก ${name}` : `ล็อก ${name}`} onClick={() => set(i.id, { lock: i.lock ? undefined : true })} className={clsx("grid h-11 w-10 place-items-center rounded-lg hover:bg-paper-200", i.lock ? "text-gold-600" : "text-earth-400")}>
              {i.lock ? <Lock size={18} /> : <LockOpen size={18} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

