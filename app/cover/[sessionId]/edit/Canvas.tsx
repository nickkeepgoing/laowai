"use client";

/** หน้ากระดาษที่กำลังจัด — แตะเลือก ลากย้าย ลากมุมย่อขยาย หมุน และดูดเข้าแนวกับขอบหรือชิ้นอื่น */

import { useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { RotateCw } from "lucide-react";
import { A5 } from "@/app/book/[token]/pages";
import { boxStyle, Folio, Inside, paperOf, textStyle, wordsOf, type Look } from "@/app/book/[token]/own";
import { PAGE_H, PAGE_W, type DesignPage, type Item, type TextItem } from "@/lib/design";
import { anchor, pull, resize } from "./geometry";

const HANDLES: Record<Item["kind"], string[]> = {
  text: ["nw", "ne", "sw", "se", "w", "e"],
  photo: ["nw", "ne", "sw", "se", "n", "s", "w", "e"],
  listen: ["nw", "ne", "sw", "se"],
  wave: ["nw", "ne", "sw", "se", "n", "s", "w", "e"],
  shape: ["nw", "ne", "sw", "se", "n", "s", "w", "e"],
  lines: ["n", "s", "w", "e"],
  spine: ["w", "e"],
  toc: ["w", "e"],
};
const CURSOR: Record<string, string> = { nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize", n: "ns-resize", s: "ns-resize", w: "ew-resize", e: "ew-resize" };
const dir = (h: string): [number, number] => [h.includes("e") ? 1 : h.includes("w") ? -1 : 0, h.includes("s") ? 1 : h.includes("n") ? -1 : 0];

/** คำของท่านย้ายและแต่งหน้าตาได้ แต่พิมพ์ทับไม่ได้ */
export const isVoice = (i: Item) => i.kind === "text" && /^(line|quote):/.test(i.src ?? "");

export default function Canvas({
  page,
  no,
  look,
  sel,
  setSel,
  editing,
  setEditing,
  crop,
  setCrop,
  mark,
  live,
  commit,
  sizes,
  setSize,
}: {
  page: DesignPage;
  no: number;
  look: Look;
  sel: string[];
  setSel: (ids: string[]) => void;
  editing: string | null;
  setEditing: (id: string | null) => void;
  crop: string | null;
  setCrop: (id: string | null) => void;
  /** จำสภาพก่อนลากไว้ให้เลิกทำได้ · เรียกครั้งเดียวต่อการลากหนึ่งครั้ง */
  mark: () => void;
  live: (items: Item[]) => void;
  commit: (items: Item[]) => void;
  /** ความสูงจริงของข้อความ รู้ได้หลังวาดเท่านั้น */
  sizes: Record<string, number>;
  setSize: (id: string, h: number) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0);
  const [guide, setGuide] = useState<{ x?: number; y?: number }>({});

  useLayoutEffect(() => {
    const el = stage.current!;
    const fit = () => setK(Math.min((el.clientWidth - 28) / PAGE_W, (el.clientHeight - 28) / PAGE_H, 1.4));
    const see = new ResizeObserver(fit);
    see.observe(el);
    fit();
    return () => see.disconnect();
  }, []);

  const tall = (i: Item) => (i.kind === "text" || i.kind === "toc" ? (sizes[i.id] ?? i.h) : i.h);

  /** ลากหนึ่งครั้ง · ขยับไม่ถึง 4px ถือว่าแค่แตะ */
  function drag(e: React.PointerEvent, move: (dx: number, dy: number, ev: PointerEvent) => void) {
    const [x0, y0, id] = [e.clientX, e.clientY, e.pointerId];
    let on = false;
    const go = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      if (!on && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
      if (!on) mark();
      on = true;
      move((ev.clientX - x0) / k, (ev.clientY - y0) / k, ev);
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener("pointermove", go);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      setGuide({});
    };
    window.addEventListener("pointermove", go);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  const take = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    // preventDefault ทำให้ช่องที่พิมพ์ค้างไว้ไม่เสียโฟกัสเอง ข้อความที่แก้จะไม่ถูกเก็บ
    (document.activeElement as HTMLElement | null)?.blur();
  };

  const swap = (next: Map<string, Partial<Item>>) => page.items.map((i) => (next.has(i.id) ? ({ ...i, ...next.get(i.id) } as Item) : i));

  /** แนวที่ดูดเข้าหา: ขอบกระดาษ ขอบเนื้อเรื่อง กลางหน้า และขอบกับกึ่งกลางของชิ้นอื่น */
  const lines = (skip: string[]) => {
    const rest = page.items.filter((i) => !skip.includes(i.id) && !i.hide && !i.r);
    return {
      xs: [0, A5.padX, PAGE_W / 2, PAGE_W - A5.padX, PAGE_W, ...rest.flatMap((i) => [i.x, i.x + i.w / 2, i.x + i.w])],
      ys: [0, A5.top, PAGE_H / 2, PAGE_H - A5.bottom, PAGE_H, ...rest.flatMap((i) => [i.y, i.y + tall(i) / 2, i.y + tall(i)])],
    };
  };

  function grab(e: React.PointerEvent, item: Item) {
    if (e.button || editing === item.id) return;
    take(e);
    let ids = sel;
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      ids = sel.includes(item.id) ? sel.filter((s) => s !== item.id) : [...sel, item.id];
      setSel(ids);
      if (!ids.includes(item.id)) return;
    } else if (!sel.includes(item.id)) setSel((ids = [item.id]));

    if (crop === item.id && item.kind === "photo") return slide(e, item);
    if (crop) setCrop(null);
    const moving = page.items.filter((i) => ids.includes(i.id) && !i.lock);
    if (item.lock || !moving.length) return;

    const L = Math.min(...moving.map((i) => i.x));
    const T = Math.min(...moving.map((i) => i.y));
    const R = Math.max(...moving.map((i) => i.x + i.w));
    const B = Math.max(...moving.map((i) => i.y + tall(i)));
    const { xs, ys } = lines(ids);
    drag(e, (dx, dy, ev) => {
      // เหลือให้จับได้เสมอ ชิ้นที่หลุดขอบไปทั้งชิ้นจะหาไม่เจอ
      let mx = Math.min(PAGE_W - 24 - L, Math.max(24 - R, dx));
      let my = Math.min(PAGE_H - 24 - T, Math.max(24 - B, dy));
      const px = ev.altKey ? null : pull([L + mx, (L + R) / 2 + mx, R + mx], xs, 6 / k);
      const py = ev.altKey ? null : pull([T + my, (T + B) / 2 + my, B + my], ys, 6 / k);
      mx += px?.d ?? 0;
      my += py?.d ?? 0;
      setGuide({ x: px?.at, y: py?.at });
      live(swap(new Map(moving.map((i) => [i.id, { x: i.x + mx, y: i.y + my }]))));
    });
  }

  /** เลื่อนรูปในกรอบ กรอบอยู่กับที่ */
  function slide(e: React.PointerEvent, item: Item & { kind: "photo" }) {
    const p = look.shelf.photos.get(item.photo);
    if (!p) return;
    const s = Math.max(item.w / p.w, item.h / p.h);
    const [ox, oy] = [p.w * s - item.w, p.h * s - item.h];
    const put = (from: number, d: number, over: number) => (over < 1 ? from : Math.min(100, Math.max(0, from - (d / over) * 100)));
    drag(e, (dx, dy) => live(swap(new Map([[item.id, { fx: put(item.fx, dx, ox), fy: put(item.fy, dy, oy) }]]))));
  }

  function stretch(e: React.PointerEvent, item: Item, h: string) {
    take(e);
    const [hx, hy] = dir(h);
    const from = { x: item.x, y: item.y, w: item.w, h: tall(item), r: item.r };
    const corner = hx !== 0 && hy !== 0;
    const keep = corner && (item.kind === "text" || item.kind === "photo" || item.kind === "listen");
    const { xs, ys } = lines([item.id]);
    const min = item.kind === "listen" ? 76 : item.kind === "shape" ? 1 : item.kind === "text" ? 24 : 14;
    drag(e, (dx, dy, ev) => {
      if (!keep && !item.r && !ev.altKey) {
        const px = hx ? pull([(hx > 0 ? from.x + from.w : from.x) + dx], xs, 6 / k) : null;
        const py = hy ? pull([(hy > 0 ? from.y + from.h : from.y) + dy], ys, 6 / k) : null;
        dx += px?.d ?? 0;
        dy += py?.d ?? 0;
        setGuide({ x: px?.at, y: py?.at });
      }
      const b = resize(from, hx, hy, dx, dy, keep, min);
      if (item.kind !== "text") return live(swap(new Map([[item.id, item.kind === "toc" ? { x: b.x, w: b.w } : b]])));
      // ลากขอบ = เปลี่ยนความกว้างแล้วเรียงบรรทัดใหม่ · ลากมุม = ตัวอักษรใหญ่ขึ้นทั้งก้อน บรรทัดขึ้นตรงที่เดิม
      if (!corner) return live(swap(new Map([[item.id, { x: b.x, y: b.y, w: b.w }]])));
      const s = Math.min(160 / item.size, Math.max(8 / item.size, b.w / from.w));
      const { x, y, w } = anchor(from, hx, hy, from.w * s, from.h * s);
      live(swap(new Map([[item.id, { x, y, w, size: Math.round(item.size * s * 10) / 10, ...(item.indent ? { indent: item.indent * s } : {}) }]])));
    });
  }

  function turn(e: React.PointerEvent, item: Item) {
    take(e);
    const o = sheet.current!.getBoundingClientRect();
    const cx = o.left + (item.x + item.w / 2) * k;
    const cy = o.top + (item.y + tall(item) / 2) * k;
    const angle = (x: number, y: number) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
    const start = angle(e.clientX, e.clientY) - (item.r ?? 0);
    drag(e, (_x, _y, ev) => {
      let r = Math.round(angle(ev.clientX, ev.clientY) - start);
      r = ((((r + 180) % 360) + 360) % 360) - 180;
      const right = Math.round(r / 45) * 45;
      if (Math.abs(r - right) <= 4) r = right;
      live(swap(new Map([[item.id, { r: r || undefined }]])));
    });
  }

  function open(item: Item) {
    if (item.lock) return;
    if (item.kind === "text" && !isVoice(item)) setEditing(item.id);
    if (item.kind === "photo") setCrop(crop === item.id ? null : item.id);
  }

  const paper = paperOf(page);
  const chosen = page.items.filter((i) => sel.includes(i.id) && !i.hide);

  return (
    <div
      ref={stage}
      className="ed-stage relative grid min-h-0 min-w-0 place-items-center overflow-hidden select-none"
      onPointerDown={(e) => {
        if (e.button) return;
        take(e);
        setSel([]);
        setCrop(null);
      }}
    >
      {k > 0 && (
        <div ref={sheet} className="relative shadow-[0_18px_44px_-24px_rgba(87,70,52,0.8)]" style={{ width: PAGE_W * k, height: PAGE_H * k }}>
          <div className={clsx(paper.className, "!absolute top-0 left-0 outline outline-1 outline-paper-400")} style={{ ...paper.style, background: paper.style.background ?? (page.bg === "paper" ? "#fffdf8" : undefined), transform: `scale(${k})`, transformOrigin: "0 0" }}>
            {page.items.map((i) =>
              i.hide ? null : (
                <Piece key={i.id} item={i} look={look} onSize={setSize} onDown={(e) => grab(e, i)} onOpen={() => open(i)}>
                  {editing === i.id && i.kind === "text" && (
                    <Typing
                      item={i}
                      value={wordsOf(i, look.shelf, look.mode, look.clipUrl) ?? ""}
                      onDone={(text) => {
                        setEditing(null);
                        const was = wordsOf(i, look.shelf, look.mode, look.clipUrl) ?? "";
                        if (!text.trim()) return commit(page.items.filter((x) => x.id !== i.id));
                        // พิมพ์ทับข้อความที่ดึงมาจากที่อื่น = เป็นข้อความของครอบครัวเองตั้งแต่นี้ไป
                        if (text !== was) commit(page.items.map((x) => (x.id === i.id ? { ...i, text, src: undefined } : x)));
                      }}
                    />
                  )}
                </Piece>
              ),
            )}
            <Folio page={page} no={no} />
          </div>

          {/* ── ชั้นบนสุด: เส้นช่วยจัดแนว กรอบ และจุดจับ ไม่ย่อตามหน้ากระดาษ ── */}
          {guide.x !== undefined && <span className="pointer-events-none absolute -inset-y-3 w-px bg-[#c0392b]" style={{ left: guide.x * k }} />}
          {guide.y !== undefined && <span className="pointer-events-none absolute -inset-x-3 h-px bg-[#c0392b]" style={{ top: guide.y * k }} />}
          {chosen.map((i) => {
            // กรอบข้อความห่างออกมานิดหนึ่ง จุดจับจะได้ไม่ทับตัวอักษร
            const gap = i.kind === "text" || i.kind === "toc" ? 7 : 0;
            const h = tall(i) * k + gap * 2;
            const w = i.w * k + gap * 2;
            const one = chosen.length === 1 && !i.lock && editing !== i.id && crop !== i.id;
            const thin = h < 14;
            return (
              <div
                key={i.id}
                className={clsx("pointer-events-none absolute", i.lock ? "ed-frame ed-frame--lock" : "ed-frame", crop === i.id && "ed-frame--crop")}
                style={{ left: i.x * k - gap, top: i.y * k - gap, width: w, height: h, transform: i.r ? `rotate(${i.r}deg)` : undefined }}
              >
                {one &&
                  HANDLES[i.kind]
                    // ชิ้นเล็กมาก จุดจับจะซ้อนกันจนกดไม่ถูก เหลือเท่าที่จำเป็น
                    .filter((d) => (thin ? d === "w" || d === "e" : d.length === 2 || (d === "n" || d === "s" ? w > 70 : h > 44 || i.kind === "text" || i.kind === "toc")))
                    .map((d) => {
                      const [hx, hy] = dir(d);
                      return (
                        <span
                          key={d}
                          data-handle={d}
                          onPointerDown={(e) => stretch(e, i, d)}
                          className={clsx("ed-handle", d.length === 1 && (hx ? "ed-handle--v" : "ed-handle--h"))}
                          style={{ left: `${(hx + 1) * 50}%`, top: `${(hy + 1) * 50}%`, cursor: CURSOR[d] }}
                        />
                      );
                    })}
                {one && i.kind !== "toc" && i.kind !== "spine" && (
                  <span
                    data-handle="turn"
                    onPointerDown={(e) => turn(e, i)}
                    className="ed-turn"
                    // ใต้ชิ้นนั้น · ชิดขอบล่างของกระดาษแล้วย้ายไปอยู่ข้างบน · ใหญ่เต็มหน้าก็อยู่ข้างใน
                    style={{ top: (i.y + tall(i)) * k + 46 <= PAGE_H * k ? h + 32 : i.y * k > 46 ? -32 : h - 36 }}
                  >
                    <RotateCw size={15} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Piece({ item, look, onDown, onOpen, onSize, children }: { item: Item; look: Look; onDown: (e: React.PointerEvent) => void; onOpen: () => void; onSize: (id: string, h: number) => void; children?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (item.kind === "text" || item.kind === "toc") onSize(item.id, ref.current!.offsetHeight);
  });
  const typing = Boolean(children);
  return (
    <div
      ref={ref}
      data-piece={item.id}
      onPointerDown={onDown}
      onDoubleClick={onOpen}
      className={clsx("ed-piece", (item.h < 14 || item.w < 14) && "ed-piece--thin", typing ? "z-10 cursor-text" : "cursor-move [&_*]:pointer-events-none")}
      style={{ ...boxStyle(item), ...(item.kind === "toc" ? { height: undefined } : {}) }}
    >
      {children || <Inside item={item} look={look} />}
    </div>
  );
}

function Typing({ item, value, onDone }: { item: TextItem; value: string; onDone: (text: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const grow = () => {
    const el = ref.current!;
    el.style.height = "0";
    el.style.height = `${el.scrollHeight}px`;
  };
  useLayoutEffect(() => {
    grow();
    ref.current!.focus();
    ref.current!.select();
  }, []);
  return (
    <textarea
      ref={ref}
      aria-label="ข้อความบนหน้ากระดาษ"
      defaultValue={value}
      maxLength={3000}
      rows={1}
      onInput={grow}
      onBlur={(e) => onDone(e.target.value)}
      onKeyDown={(e) => e.key === "Escape" && e.currentTarget.blur()}
      className="block w-full resize-none overflow-hidden bg-paper-50/90 p-0 outline-2 outline-gold-500 select-text"
      style={textStyle(item)}
    />
  );
}
