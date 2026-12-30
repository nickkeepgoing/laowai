"use client";

/**
 * จัดหน้าหนังสือแบบเดียวกับโปรแกรมทำโปสเตอร์: จับชิ้นไหนก็ได้แล้วลาก
 *
 * จอกว้าง: หน้าทั้งหมดอยู่ซ้าย กระดาษอยู่กลาง เครื่องมืออยู่ขวา
 * มือถือ: กระดาษอยู่บน เครื่องมืออยู่ล่างตลอดเวลา ไม่เด้งขึ้นมาบังของที่กำลังจัด
 *
 * บันทึกเองทุกครั้งที่หยุดมือ และเลิกทำได้ทุกขั้น จึงไม่มีปุ่ม "บันทึก" และไม่ต้องถามยืนยันก่อนเอาอะไรออก
 */

import { memo, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowDown, ArrowLeft, ArrowUp, Check, ChevronLeft, ChevronRight, Copy, Files, Layers, Loader2, Plus, Redo2, SlidersHorizontal, Trash2, Undo2 } from "lucide-react";
import { OwnPage, Ripper, shelfOf, useOwnPages, type Look } from "@/app/book/[token]/own";
import Sheet from "@/components/Sheet";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui";
import { ApiError, postJson } from "@/lib/api";
import { everything, type Book } from "@/lib/book";
import { newId, PAGE_W, type DesignPage, type Item } from "@/lib/design";
import { forPrint, sendPhoto, TOO_SMALL } from "@/lib/shrink";
import type { Photo } from "@/lib/types";
import Canvas from "./Canvas";
import { AddPanel, LayersPanel, StylePanel, type Tools } from "./Panel";
import "@/app/book/book.css";
import "@/components/book-cover.css";
import "./editor.css";

type Props = { sessionId: string; book: Book; rev: number; bookHref: string; clipUrl: string };

export default function BookEditor(props: Props) {
  const [pages, ripper] = useOwnPages(props.book, true);
  return (
    <div className="book-reader ed">
      {ripper}
      {pages ? <Studio {...props} first={pages} /> : <p className="col-span-full row-span-full place-self-center text-lg text-earth-700">กำลังเปิดเล่ม…</p>}
    </div>
  );
}

/* ═════════ ประวัติ ═════════ */

/** auto = ยังเป็นแบบที่ระบบจัดให้ ไม่ต้องเก็บ */
type Doc = { pages: DesignPage[]; auto: boolean };
type History = { past: Doc[]; now: Doc; next: Doc[] };
type Act = { do: "mark" | "undo" | "redo" } | { do: "live" | "set"; pages: DesignPage[]; auto?: boolean };

function history(h: History, a: Act): History {
  switch (a.do) {
    case "mark":
      return { past: [...h.past.slice(-99), h.now], now: h.now, next: [] };
    case "live":
      return { ...h, now: { pages: a.pages, auto: false } };
    case "set":
      return { past: [...h.past.slice(-99), h.now], now: { pages: a.pages, auto: a.auto ?? false }, next: [] };
    case "undo":
      return h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1)!, next: [h.now, ...h.next] } : h;
    case "redo":
      return h.next.length ? { past: [...h.past, h.now], now: h.next[0], next: h.next.slice(1) } : h;
  }
}

/* ═════════ บันทึกเอง ═════════ */

type Saved = "saved" | "saving" | "error" | "conflict";

function useAutosave(sessionId: string, firstRev: number, doc: Doc, known: string[]) {
  const [state, setState] = useState<Saved>("saved");
  const rev = useRef(firstRev);
  const dirty = useRef(false);
  const busy = useRef<Promise<boolean> | null>(null);
  const latest = useRef({ doc, known });
  latest.current = { doc, known };
  /** แบบที่อยู่ในคลังตอนนี้ */
  const kept = useRef(doc);

  /** คืน true เมื่อทุกอย่างอยู่ในคลังแล้ว · ส่งทีละครั้ง ระหว่างส่งมีแก้เพิ่มก็ส่งต่อ */
  const flush = useCallback((): Promise<boolean> => {
    busy.current ??= (async () => {
      try {
        while (dirty.current) {
          dirty.current = false;
          setState("saving");
          const { doc, known } = latest.current;
          const body = JSON.stringify({ sessionId, rev: rev.current, design: doc.auto ? null : { v: 1, pages: doc.pages, known } });
          rev.current = (await postJson<{ rev: number }>("/api/book/design", { method: "PUT", headers: { "Content-Type": "application/json" }, body })).rev;
          kept.current = doc;
        }
        setState("saved");
        return true;
      } catch (e) {
        dirty.current = true;
        setState(e instanceof ApiError && e.status === 409 ? "conflict" : "error");
        return false;
      } finally {
        busy.current = null;
      }
    })();
    return busy.current;
  }, [sessionId]);

  useEffect(() => {
    // เปิดดูเฉย ๆ หรือเลิกทำกลับมาเหมือนในคลัง ไม่ต้องบันทึก
    if (doc === kept.current && !busy.current) {
      dirty.current = false;
      setState("saved");
      return;
    }
    dirty.current = true;
    setState((s) => (s === "conflict" ? s : "saving"));
    const t = setTimeout(flush, 900);
    return () => clearTimeout(t);
  }, [doc, flush]);

  useEffect(() => {
    const leave = (e: BeforeUnloadEvent) => dirty.current && e.preventDefault();
    // มือถือสลับแอปแล้วแท็บอาจถูกปิดโดยไม่บอก
    const hide = () => document.hidden && dirty.current && void flush();
    window.addEventListener("beforeunload", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [flush]);

  return [state, flush] as const;
}

/* ═════════ หน้าจัดเล่ม ═════════ */

type Tab = "pages" | "add" | "style" | "layers";

function Studio({ sessionId, book: given, rev, bookHref, clipUrl, first }: Props & { first: DesignPage[] }) {
  const router = useRouter();
  const { toast, error } = useToast();
  const [extra, setExtra] = useState(given.extra);
  const book = useMemo(() => ({ ...given, extra }), [given, extra]);
  const [h, act] = useReducer(history, { past: [], now: { pages: first, auto: given.design === null }, next: [] });
  const { pages, auto } = h.now;
  const known = useMemo(() => everything(book), [book]);
  const [saved, flush] = useAutosave(sessionId, rev, h.now, known);

  const [cur, setCur] = useState(first[0].id);
  const no = Math.max(0, pages.findIndex((p) => p.id === cur));
  const page = pages[no];
  const [sel, setSel] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [crop, setCrop] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("style");
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [uploading, setUploading] = useState(false);
  const [later, setLater] = useState(false);
  const [reset, setReset] = useState<"" | "ask" | "go">("");
  const plain = useMemo(() => ({ ...given, design: null }), [given]);
  const board = useRef<Item[]>([]);

  const look: Look = useMemo(() => ({ shelf: shelfOf(book), pages, mode: "screen", clipUrl }), [book, pages, clipUrl]);

  const go = useCallback((id: string) => {
    setCur(id);
    setSel([]);
    setCrop(null);
    setEditing(null);
  }, []);
  const pick = (ids: string[]) => {
    setSel(ids);
    if (ids.length && tab !== "layers") setTab("style");
  };

  const withItems = (items: Item[]) => pages.map((p) => (p.id === page.id ? { ...p, items } : p));
  const commit = (items: Item[]) => act({ do: "set", pages: withItems(items) });
  const setSize = useCallback((id: string, v: number) => setSizes((s) => (s[id] === v ? s : { ...s, [id]: v })), []);

  /** เลิกทำแล้วพาไปหน้าที่เปลี่ยน ไม่งั้นมองไม่เห็นว่าอะไรกลับมา */
  const travel = (to: "undo" | "redo") => {
    const next = to === "undo" ? h.past.at(-1) : h.next[0];
    if (!next) return;
    const at = next.pages.findIndex((p, i) => p !== pages[i]);
    act({ do: to });
    if (at >= 0 && next.pages.length) go(next.pages[at].id);
    else if (!next.pages.some((p) => p.id === cur)) go(next.pages[Math.min(no, next.pages.length - 1)].id);
    setSel([]);
  };

  const remove = () => {
    if (!sel.length) return;
    commit(page.items.filter((i) => !sel.includes(i.id)));
    setSel([]);
  };
  const paste = (items: Item[], shift = 16) => {
    if (!items.length) return;
    const made = items.map((i) => ({ ...i, id: newId(), x: i.x + shift, y: i.y + shift, lock: undefined }));
    commit([...page.items, ...made]);
    pick(made.map((i) => i.id));
  };
  const chosen = () => page.items.filter((i) => sel.includes(i.id));

  /* ── หน้า ── */
  const setPages = (next: DesignPage[], show: string) => {
    act({ do: "set", pages: next });
    go(show);
  };
  const put = (p: DesignPage) => setPages([...pages.slice(0, no + 1), p, ...pages.slice(no + 1)], p.id);
  const pageTools = [
    { name: "เพิ่มหน้า", Icon: Plus, go: () => put({ id: newId(), bg: "paper", folio: true, items: [], ...(page.ch ? { ch: page.ch } : {}) }) },
    { name: "ทำซ้ำหน้านี้", Icon: Copy, go: () => put({ ...page, id: newId(), items: page.items.map((i) => ({ ...i, id: newId() })) }) },
    { name: "เลื่อนหน้าขึ้น", Icon: ArrowUp, off: no === 0, go: () => shift(no, no - 1) },
    { name: "เลื่อนหน้าลง", Icon: ArrowDown, off: no === pages.length - 1, go: () => shift(no, no + 1) },
    {
      name: "ลบหน้านี้",
      Icon: Trash2,
      off: pages.length < 2,
      go: () => {
        setPages(pages.filter((p) => p !== page), (pages[no + 1] ?? pages[no - 1]).id);
        toast("ลบหน้าแล้ว กดเลิกทำเพื่อเอาคืน");
      },
    },
  ];
  function shift(from: number, to: number) {
    const next = [...pages];
    next.splice(to, 0, ...next.splice(from, 1));
    setPages(next, pages[from].id);
  }

  /* ── รูป ── */
  async function upload(file: File): Promise<Photo | null> {
    setUploading(true);
    try {
      const pic = await forPrint(file).catch(() => {
        throw new Error("เปิดรูปนี้ไม่ได้ ลองเลือกรูปอื่น");
      });
      const p = await sendPhoto(pic, { sessionId, free: "1" });
      if (Math.max(p.w, p.h) < TOO_SMALL) toast("รูปนี้เล็ก ถ้าพิมพ์เป็นเล่มอาจไม่คม");
      setExtra((xs) => [...xs, p]);
      return p;
    } catch (e) {
      error(e instanceof Error ? e.message : "ส่งรูปไม่สำเร็จ ลองอีกครั้ง");
      return null;
    } finally {
      setUploading(false);
    }
  }
  async function dropPhoto(p: Photo) {
    try {
      await postJson("/api/photo", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id }) });
      setExtra((xs) => xs.filter((x) => x.id !== p.id));
    } catch (e) {
      error(e instanceof Error ? e.message : "ลบไม่สำเร็จ ลองอีกครั้ง");
    }
  }

  const tools: Tools = {
    page,
    pages,
    look,
    book,
    sel,
    setSel: pick,
    commit,
    add: (item, typing) => {
      commit([...page.items, item]);
      pick([item.id]);
      if (typing) setEditing(item.id);
    },
    setPage: (patch) => act({ do: "set", pages: pages.map((p) => (p === page ? { ...p, ...patch } : p)) }),
    remove,
    copy: () => paste(chosen()),
    moveTo: (id) => {
      const moving = chosen();
      act({ do: "set", pages: pages.map((p) => (p === page ? { ...p, items: p.items.filter((i) => !sel.includes(i.id)) } : p.id === id ? { ...p, items: [...p.items, ...moving] } : p)) });
      go(id);
      setSel(moving.map((i) => i.id));
    },
    order: (by) => {
      const next = [...page.items];
      const at = next.map((i, n) => (sel.includes(i.id) ? n : -1)).filter((n) => n >= 0);
      for (const n of by > 0 ? at.reverse() : at) {
        const to = n + by;
        if (next[to] && !sel.includes(next[to].id)) [next[n], next[to]] = [next[to], next[n]];
      }
      commit(next);
    },
    edit: setEditing,
    crop,
    setCrop,
    upload,
    dropPhoto,
    uploading,
    reset: () => setReset("ask"),
    auto,
    sizes,
  };

  /* ── แป้นพิมพ์ ── */
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    const el = e.target as HTMLElement;
    if (el.closest("input, textarea, select, dialog")) return;
    const cmd = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    const step = e.shiftKey ? 10 : 1;
    const by = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] }[k];
    const run = (f: () => void) => {
      e.preventDefault();
      f();
    };
    if (cmd && k === "z") return run(() => travel(e.shiftKey ? "redo" : "undo"));
    if (cmd && k === "y") return run(() => travel("redo"));
    if (cmd && k === "v") return run(() => paste(board.current));
    if (cmd && k === "a") return run(() => pick(page.items.filter((i) => !i.hide && !i.lock).map((i) => i.id)));
    if (!sel.length) return;
    if (cmd && (k === "c" || k === "x")) {
      // มีข้อความลากเลือกอยู่ในแผง ให้คัดลอกข้อความตามปกติ
      if (window.getSelection()?.toString()) return;
      return run(() => {
        board.current = chosen();
        if (k === "x") remove();
      });
    }
    if (cmd && k === "d") return run(() => paste(chosen()));
    if (k === "delete" || k === "backspace") return run(remove);
    if (k === "escape") return run(() => (crop ? setCrop(null) : setSel([])));
    if (by) return run(() => commit(page.items.map((i) => (sel.includes(i.id) && !i.lock ? { ...i, x: i.x + by[0], y: i.y + by[1] } : i))));
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const [leaving, setLeaving] = useState(false);
  const leave = async (href: string) => {
    (document.activeElement as HTMLElement | null)?.blur();
    setLeaving(true);
    // ข้อความที่เพิ่งพิมพ์เสร็จต้องเข้าคิวบันทึกก่อน
    await new Promise((r) => setTimeout(r, 0));
    if (await flush()) router.push(href);
    else setLeaving(false);
  };

  const icon = "grid h-11 w-11 shrink-0 place-items-center rounded-full text-earth-900 transition hover:bg-gold-200 disabled:opacity-30";
  const strip = <Strip pages={pages} cur={page.id} book={book} clipUrl={clipUrl} go={go} shift={shift} />;
  const bar = pageTools.map(({ name, Icon, off, go }) => (
    <button key={name} type="button" onClick={go} disabled={off} aria-label={name} title={name} className={icon}>
      <Icon size={20} />
    </button>
  ));

  return (
    <>
      {/* ── แถบบน ── */}
      <div className="ed-top flex items-center gap-1 border-b border-paper-300 bg-paper-50 px-2 sm:px-4">
        <button type="button" onClick={() => leave(`/cover/${sessionId}`)} aria-label="กลับไปหน้าจัดเล่ม" className={icon}>
          <ArrowLeft size={20} />
        </button>
        <h1 className="mr-auto ml-1 min-w-0 truncate font-serif text-[1.15rem] text-earth-900 max-sm:sr-only">จัดหน้าเล่มของ{book.elderName}</h1>
        <div role="status" className="flex items-center gap-1.5 px-1 text-[15px] text-earth-700 max-sm:mr-auto">
          {saved === "saved" ? (
            !auto && (
              <>
                <Check size={17} className="text-verified-600" /> บันทึกแล้ว
              </>
            )
          ) : saved === "saving" ? (
            <>
              <Loader2 size={17} className="animate-spin" /> กำลังบันทึก
            </>
          ) : (
            <button type="button" onClick={() => (saved === "conflict" ? setLater(false) : void flush())} className="min-h-11 font-medium text-red-700 underline underline-offset-4">
              ยังไม่ได้บันทึก ลองใหม่
            </button>
          )}
        </div>
        <button type="button" onClick={() => travel("undo")} disabled={!h.past.length} aria-label="เลิกทำ" title="เลิกทำ (Ctrl+Z)" className={icon}>
          <Undo2 size={20} />
        </button>
        <button type="button" onClick={() => travel("redo")} disabled={!h.next.length} aria-label="ทำอีกครั้ง" title="ทำอีกครั้ง (Ctrl+Y)" className={icon}>
          <Redo2 size={20} />
        </button>
        <Button className="ml-1 !min-h-11 !rounded-full" onClick={() => leave(bookHref)} disabled={leaving}>
          ดูเล่ม
        </Button>
      </div>

      {/* ── หน้าทั้งหมด (จอกว้าง) ── */}
      <aside className="ed-strip border-r border-paper-300 bg-paper-100 max-lg:hidden" aria-label="หน้าทั้งหมด">
        {strip}
      </aside>

      {/* ── กระดาษ ── */}
      <Canvas
        page={page}
        no={no}
        look={look}
        sel={sel}
        setSel={pick}
        editing={editing}
        setEditing={setEditing}
        crop={crop}
        setCrop={setCrop}
        mark={() => act({ do: "mark" })}
        live={(items) => act({ do: "live", pages: withItems(items) })}
        commit={commit}
        sizes={sizes}
        setSize={setSize}
      />
      <div className="ed-bar flex items-center justify-center gap-1">
        <button type="button" onClick={() => go(pages[no - 1].id)} disabled={no === 0} aria-label="หน้าก่อน" className={icon}>
          <ChevronLeft size={22} />
        </button>
        <span className="min-w-28 text-center text-earth-800 tabular-nums" aria-live="polite">
          {no === 0 ? "ปก" : no === pages.length - 1 ? "ปกหลัง" : `หน้า ${no} จาก ${pages.length - 2}`}
        </span>
        <button type="button" onClick={() => go(pages[no + 1].id)} disabled={no === pages.length - 1} aria-label="หน้าต่อไป" className={icon}>
          <ChevronRight size={22} />
        </button>
        <span className="mx-2 h-6 w-px bg-paper-400 max-lg:hidden" aria-hidden />
        <span className="flex max-lg:hidden">{bar}</span>
      </div>

      {/* ── เครื่องมือ ── */}
      <section className="ed-panel flex min-h-0 flex-col border-paper-300 bg-paper-50 max-lg:border-t lg:border-l" aria-label="เครื่องมือ">
        <div role="tablist" className="flex shrink-0 border-b border-paper-300">
          {(
            [
              ["pages", "หน้า", Files],
              ["add", "เพิ่ม", Plus],
              ["style", "แต่ง", SlidersHorizontal],
              ["layers", "เลเยอร์", Layers],
            ] as const
          ).map(([id, name, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls="ed-tools"
              onClick={() => setTab(id)}
              className={clsx("flex min-h-12 flex-1 items-center justify-center gap-1.5 border-b-[3px] text-[16px] font-medium transition", id === "pages" && "lg:hidden", tab === id ? "border-gold-500 text-earth-900" : "border-transparent text-earth-700 hover:bg-paper-200")}
            >
              <Icon size={18} /> {name}
            </button>
          ))}
        </div>
        {/* key: เปลี่ยนแท็บหรือเลือกชิ้นใหม่แล้วกลับไปเริ่มที่บนสุด */}
        <div key={tab === "style" ? sel.join() : tab} id="ed-tools" role="tabpanel" aria-labelledby={`tab-${tab}`} className="min-h-0 flex-1 overflow-y-auto p-4 pb-6">
          {tab === "pages" && (
            <div className="lg:hidden">
              <div className="sticky -top-1 z-10 mb-3 flex justify-between rounded-2xl border border-paper-300 bg-paper-100 px-2">{bar}</div>
              {strip}
            </div>
          )}
          {tab === "add" && <AddPanel t={tools} />}
          {tab === "style" && <StylePanel t={tools} />}
          {tab === "layers" && <LayersPanel t={tools} />}
        </div>
      </section>

      {reset === "go" && (
        <Ripper
          book={plain}
          done={(made) => {
            setReset("");
            act({ do: "set", pages: made, auto: true });
            go(made[0].id);
          }}
        />
      )}
      <Sheet
        open={reset === "ask"}
        onClose={() => setReset("")}
        title="กลับไปแบบที่ระบบจัดให้?"
        description="ทุกหน้าที่จัดเองจะถูกแทนที่ กดเลิกทำเพื่อเอาคืนได้ตราบที่ยังไม่ออกจากหน้านี้"
        footer={
          <>
            <Button variant="danger" size="lg" onClick={() => setReset("go")}>
              จัดให้ใหม่ทั้งเล่ม
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setReset("")}>
              เก็บที่จัดไว้
            </Button>
          </>
        }
      />
      <Sheet
        open={saved === "conflict" && !later}
        onClose={() => setLater(true)}
        title="เล่มนี้ถูกแก้จากอีกเครื่องแล้ว"
        description="โหลดหน้านี้ใหม่เพื่อเห็นแบบล่าสุดแล้วทำต่อ สิ่งที่เพิ่งแก้ในเครื่องนี้หลังจากนั้นยังไม่ถูกบันทึก"
        footer={
          <Button size="lg" onClick={() => window.location.reload()}>
            โหลดแบบล่าสุด
          </Button>
        }
      />
    </>
  );
}

/* ═════════ แถบหน้าทั้งหมด ═════════ */

const THUMB = 104;

function Strip({ pages, cur, book, clipUrl, go, shift }: { pages: DesignPage[]; cur: string; book: Book; clipUrl: string; go: (id: string) => void; shift: (from: number, to: number) => void }) {
  const box = useRef<HTMLOListElement>(null);
  const [held, setHeld] = useState<number | null>(null);
  useEffect(() => {
    // Chrome รุ่นใหม่คืน Promise จาก scrollIntoView ถ้าส่งต่อออกไป React จะนึกว่าเป็นตัวเก็บกวาด
    void box.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [cur]);
  return (
    <ol ref={box} className="ed-thumbs">
      {pages.map((p, n) => (
        <li
          key={p.id}
          draggable
          onDragStart={() => setHeld(n)}
          onDragEnd={() => setHeld(null)}
          onDragOver={(e) => held !== null && e.preventDefault()}
          onDrop={() => held !== null && held !== n && shift(held, n)}
          className={clsx(held === n && "opacity-40")}
        >
          <button type="button" onClick={() => go(p.id)} aria-current={p.id === cur ? "page" : undefined} className="ed-thumb" aria-label={n === 0 ? "ปก" : n === pages.length - 1 ? "ปกหลัง" : `หน้า ${n}`}>
            <span className="ed-thumb__paper">
              <Thumb page={p} no={n} book={book} pages={pages} clipUrl={clipUrl} />
            </span>
            <span className="text-[14px] text-earth-700">{n === 0 ? "ปก" : n === pages.length - 1 ? "ปกหลัง" : n}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

/** ลากชิ้นเดียวต้องวาดใหม่แค่หน้านั้น ไม่ใช่ทั้งเล่ม · มีแต่หน้าสารบัญที่ขึ้นกับหน้าอื่น */
const Thumb = memo(
  function Thumb({ page, no, book, pages, clipUrl }: { page: DesignPage; no: number; book: Book; pages: DesignPage[]; clipUrl: string }) {
    return <OwnPage page={page} no={no} book={book} pages={pages} mode="screen" clipUrl={clipUrl} k={THUMB / PAGE_W} />;
  },
  (a, b) => a.page === b.page && a.no === b.no && a.book === b.book && !(a.pages !== b.pages && b.page.items.some((i) => i.kind === "toc")),
);
