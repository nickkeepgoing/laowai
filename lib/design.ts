/**
 * เล่มที่ครอบครัวจัดเอง — ทุกชิ้นบนหน้ากระดาษย้าย ย่อ ซ้อน และเอาออกได้
 *
 * หน้า A5 หนึ่งหน้า = 559×793 หน่วย ใช้พิกัดเดียวกันทั้งตอนจัด ตอนอ่าน และตอนพิมพ์ จอเล็กแค่ย่อทั้งหน้า
 *
 * กติกาที่ทำให้จัดเองได้โดยไม่เสียหัวใจของเว็บ:
 * - คำของท่านไม่ถูกคัดลอกมาเก็บ ชิ้นข้อความเก็บแค่ว่า "ย่อหน้าไหน" (src) แก้คำที่ต้นทางแล้วเล่มเปลี่ยนตาม
 *   และพิมพ์คำใหม่ใส่ปากท่านในหน้าจัดเล่มไม่ได้
 * - known = สิ่งที่เคยเห็นตอนจัด · อยู่ใน known แต่ไม่อยู่บนหน้าไหน = ครอบครัวเอาออก จึงไม่ส่งไปกับลิงก์ด้วย
 *   ไม่อยู่ใน known = เพิ่งเพิ่มทีหลัง (ยืนยันบทใหม่ ใส่รูปใหม่) ระบบต่อหน้าให้เอง เล่มจะไม่มีวันขาดเรื่อง
 */

export const PAGE_W = 559;
export const PAGE_H = 793;

export type Align = "left" | "center" | "right";
export type FontKey = "book" | "sans" | "head";

type Base = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** องศา */
  r?: number;
  lock?: boolean;
  hide?: boolean;
};

export type TextItem = Base & {
  kind: "text";
  /** ข้อความที่ครอบครัวพิมพ์เอง · มี src = ดึงจากต้นทาง ช่องนี้ว่าง */
  text: string;
  /** line:<ref> ย่อหน้า · quote:<บท> · cap:<รูป> · listen:<คลิป> · name title note by how url sum days */
  src?: string;
  /** ย่อหน้าที่ยาวข้ามหน้า แบ่งเป็นท่อน ท่อนสุดท้ายไม่มี to คำจึงไม่หายแม้แก้ให้ยาวขึ้น */
  from?: number;
  to?: number;
  font: FontKey;
  size: number;
  weight: number;
  /** ความสูงบรรทัดเป็นเท่าของขนาดอักษร */
  lh: number;
  color: string;
  align: Align;
  indent?: number;
};
/** photo = รหัสรูป หรือ "cover" · fx fy = ส่วนไหนของรูปอยู่กลางกรอบ (ร้อยละ) */
export type PhotoItem = Base & { kind: "photo"; photo: string; fx: number; fy: number; round?: number };
/** ปุ่มฟังบนจอ = QR บนกระดาษ · clip = รหัสคลิป, "book" ทั้งเล่ม, "qr" เป็น QR เสมอ (ปกหลัง) */
export type ListenItem = Base & { kind: "listen"; clip: string };
export type WaveItem = Base & { kind: "wave"; ch: string; color: string; cap?: boolean };
export type ShapeItem = Base & { kind: "shape"; color: string; round?: number };
export type BlockItem = Base & { kind: "toc" | "lines" | "spine" };
export type Item = TextItem | PhotoItem | ListenItem | WaveItem | ShapeItem | BlockItem;

/** พื้นหน้ากระดาษ · cloth = ผ้าทองแบบปก */
export const BACKGROUNDS = {
  paper: { name: "กระดาษ", css: "" },
  cream: { name: "ครีม", css: "#fbf4e4" },
  gold: { name: "ทองอ่อน", css: "#f6e3b4" },
  rose: { name: "ชมพูอ่อน", css: "#f8e8e0" },
  sage: { name: "เขียวอ่อน", css: "#e9eddd" },
  sky: { name: "ฟ้าอ่อน", css: "#e4ecee" },
  cloth: { name: "ผ้าทอง", css: "" },
} as const;
export type Background = keyof typeof BACKGROUNDS;

export type DesignPage = {
  id: string;
  bg: Background;
  /** หน้านี้เป็นของบทไหน ใช้หาเลขหน้าในสารบัญ */
  ch?: string;
  /** มีเลขหน้า */
  folio?: boolean;
  items: Item[];
};

export type Design = { v: 1; pages: DesignPage[]; known: string[] };

export const newId = () => Math.random().toString(36).slice(2, 9);

/** สิ่งที่ยังอยู่บนหน้ากระดาษ: ref ของย่อหน้า, ph:<รหัสรูป>, quote:<บท> */
export function placed(d: Design): Set<string> {
  const on = new Set<string>();
  for (const i of d.pages.flatMap((p) => p.items)) {
    if (i.hide) continue;
    if (i.kind === "text" && i.src?.startsWith("line:")) on.add(i.src.slice(5));
    if (i.kind === "text" && i.src?.startsWith("quote:")) on.add(i.src);
    if (i.kind === "photo") on.add(`ph:${i.photo}`);
  }
  return on;
}

/** ครอบครัวเอาออกจากเล่มแล้ว */
export function takenOut(d: Design): (key: string) => boolean {
  const on = placed(d);
  const known = new Set(d.known);
  return (key) => known.has(key) && !on.has(key);
}

/* ═════════ ตรวจสิ่งที่ส่งมาจากเบราว์เซอร์ ═════════ */

const MAX_PAGES = 160;
const MAX_ITEMS = 80;
/** ตัวอักษรที่พิมพ์เองทั้งเล่มกับโครงหน้า · เล่ม 100 หน้าจริงอยู่ราว 150 KB */
export const MAX_DESIGN_BYTES = 500_000;

type Raw = Record<string, unknown>;
const num = (v: unknown, lo: number, hi: number, or: number) => {
  const n = typeof v === "number" && Number.isFinite(v) ? v : or;
  return Math.round(Math.min(hi, Math.max(lo, n)) * 100) / 100;
};
const key = (v: unknown): string | null => (typeof v === "string" && /^[\w.:-]{1,80}$/.test(v) ? v : null);
const hex = (v: unknown, or: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : or);
const words = (v: unknown) =>
  String(v ?? "")
    .replace(/\r/g, "")
    .replace(/[^\P{Cc}\n]/gu, " ")
    .slice(0, 3000);
const SRC = /^(line|quote|cap|listen):[\w.:+-]{1,80}$|^(name|title|note|by|how|url|sum|days)$/;

function item(v: unknown): Item | null {
  const o = (v ?? {}) as Raw;
  const id = key(o.id);
  if (!id) return null;
  // ปล่อยให้เลยขอบกระดาษได้หนึ่งหน้า (รูปเต็มขอบ) แต่ต้องไม่หลุดไปจนหาไม่เจอ
  const base: Base = {
    id,
    x: num(o.x, -PAGE_W, PAGE_W * 2, 0),
    y: num(o.y, -PAGE_H, PAGE_H * 2, 0),
    w: num(o.w, 1, PAGE_W * 2, 100),
    h: num(o.h, 1, PAGE_H * 2, 100),
    ...(o.r ? { r: num(o.r, -360, 360, 0) } : {}),
    ...(o.lock === true ? { lock: true } : {}),
    ...(o.hide === true ? { hide: true } : {}),
  };
  const round = o.round ? { round: num(o.round, 0, 400, 0) } : {};
  switch (o.kind) {
    case "text": {
      const src = typeof o.src === "string" && SRC.test(o.src) ? o.src : undefined;
      if (o.src && !src) return null;
      return {
        ...base,
        kind: "text",
        text: src ? "" : words(o.text),
        ...(src ? { src } : {}),
        ...(o.from ? { from: num(o.from, 0, 1e6, 0) } : {}),
        ...(o.to ? { to: num(o.to, 0, 1e6, 0) } : {}),
        font: o.font === "sans" || o.font === "head" ? o.font : "book",
        size: num(o.size, 8, 160, 18),
        weight: num(o.weight, 300, 700, 400),
        lh: num(o.lh, 1, 3, 1.7),
        color: hex(o.color, "#241d14"),
        align: o.align === "center" || o.align === "right" ? o.align : "left",
        ...(o.indent ? { indent: num(o.indent, -60, 120, 0) } : {}),
      };
    }
    case "photo": {
      const photo = key(o.photo);
      return photo ? { ...base, kind: "photo", photo, fx: num(o.fx, 0, 100, 50), fy: num(o.fy, 0, 100, 30), ...round } : null;
    }
    case "listen": {
      const clip = key(o.clip);
      // เล็กกว่า 2 ซม. กล้องมือถืออ่าน QR ยาก
      return clip ? { ...base, w: Math.max(76, base.w), h: Math.max(76, base.h), kind: "listen", clip } : null;
    }
    case "wave": {
      const ch = key(o.ch);
      return ch ? { ...base, kind: "wave", ch, color: hex(o.color, "#cf9f45"), ...(o.cap === true ? { cap: true } : {}) } : null;
    }
    case "shape":
      return { ...base, kind: "shape", color: hex(o.color, "#e0cda6"), ...round };
    case "toc":
    case "lines":
    case "spine":
      return { ...base, kind: o.kind };
    default:
      return null;
  }
}

/** คืน null เมื่อไม่ใช่เล่ม · ค่าที่เกินขอบเขตถูกดึงกลับ ฟิลด์แปลกปลอมถูกทิ้ง */
export function cleanDesign(v: unknown): Design | null {
  const o = (v ?? {}) as Raw;
  if (o.v !== 1 || !Array.isArray(o.pages) || o.pages.length < 1 || o.pages.length > MAX_PAGES) return null;
  const pages: DesignPage[] = [];
  for (const raw of o.pages) {
    const p = (raw ?? {}) as Raw;
    const id = key(p.id);
    if (!id || !Array.isArray(p.items) || p.items.length > MAX_ITEMS) return null;
    const ch = key(p.ch);
    pages.push({
      id,
      bg: typeof p.bg === "string" && Object.hasOwn(BACKGROUNDS, p.bg) ? (p.bg as Background) : "paper",
      ...(ch ? { ch } : {}),
      ...(p.folio === true ? { folio: true } : {}),
      items: p.items.map(item).filter((i) => i !== null),
    });
  }
  const known = Array.isArray(o.known) ? o.known.filter((k): k is string => key(k) !== null).slice(0, 4000) : [];
  return { v: 1, pages, known };
}
