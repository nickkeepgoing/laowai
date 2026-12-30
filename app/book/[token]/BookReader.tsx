"use client";

/**
 * เครื่องอ่านหนังสือชีวิต — เปิดทีละหน้าเหมือนหนังสือจริง และอ่านให้ฟังด้วยเสียงท่าน
 *
 * สิ่งที่ครอบครัวได้คือของที่ระลึก ไม่ใช่ไฟล์เอกสาร ความรู้สึกตอนเปิดหน้าแรกจึงเป็นส่วนหนึ่งของงาน
 *
 * วิธีพลิก (sheet model): กระดาษ 1 แผ่นมีสองหน้า พลิก = หมุน rotateY(-180deg) รอบสัน
 * มือถือใช้ 1 หน้าต่อแผ่น เพราะสองหน้าคู่จะเล็กจนอ่านไม่ออก
 *
 * เสียงเล่นต่อเนื่องทีละเรื่องแบบเพลย์ลิสต์: ย่อหน้าที่ท่านกำลังพูดสว่างขึ้น ถึงหน้าถัดไปแล้วพลิกให้เอง
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import clsx from "clsx";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, ImagePlus, Loader2, Pause, Play, Printer, Share2 } from "lucide-react";
import { envelope } from "@/lib/envelope";
import type { Book } from "@/lib/book";
import { PAGE_H, PAGE_W, type DesignPage } from "@/lib/design";
import { shelfOf, spanOf, useOwnPages, usePages } from "./own";
import { A5, Face, Measure, metrics, type Live, type PageOf } from "./pages";
import "../book.css";

/** เล่มจริงมีจำนวนหน้าเป็นเลขคู่เสมอ เพิ่มหรือลบหน้าเองแล้วเป็นเลขคี่ ปกหลังจะไปอยู่ผิดด้าน */
const even = (pages: DesignPage[]): PageOf[] => {
  const all = pages.length % 2 ? [...pages.slice(0, -1), { id: "blank", bg: "paper" as const, items: [] }, ...pages.slice(-1)] : pages;
  return all.map((own) => ({ kind: "own", own }));
};

export default function BookReader({
  book,
  clipUrl,
  backHref,
  editHref,
}: {
  book: Book;
  clipUrl: string;
  /** คนในครอบครัวกลับไปหน้าหลัก คนที่ได้ลิงก์มากลับหน้าแรก */
  backHref: string;
  /** เฉพาะเจ้าของ */
  editHref?: string;
}) {
  const [zoom, setZoom] = useState(1.15);
  const [twoUp, setTwoUp] = useState(false);
  const [size, setSize] = useState({ w: 420, h: 594 });
  const [printing, setPrinting] = useState<"" | "wait" | "ready">("");
  const stage = useRef<HTMLDivElement>(null);
  const m = useMemo(() => metrics(size.w, size.h, zoom), [size, zoom]);
  /** ครอบครัวจัดหน้าไว้เอง → เปิดหน้านั้นก่อน · ปุ่ม ก สลับไปแบบตัวใหญ่ที่เรียงใหม่ให้พอดีจอ */
  const [arranged, setArranged] = useState(book.design !== null);
  const [own, ripper] = useOwnPages(book, book.design !== null);
  const ownPages = useMemo(() => own && even(own), [own]);
  const [flow, measure] = usePages(book, m);
  const pages = arranged ? ownPages : flow;

  useLayoutEffect(() => {
    const fit = () => {
      const el = stage.current!;
      // หัก padding ของเวที ไม่งั้นหน้ากระดาษกว้างเกินที่จริงแล้วเบี้ยวไปทางขวา
      const cs = getComputedStyle(el);
      const availW = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const availH = Math.max(380, window.innerHeight - 188);
      const spread = window.innerWidth >= 900;
      const maxW = spread ? availW / 2 : availW;
      const w = Math.floor(Math.min(maxW, availH / 1.414));
      // จอมือถือสูงกว่ากระดาษ A5 ใช้ที่ว่างให้หมด จะได้ไม่ต้องพลิกบ่อย
      const h = Math.floor(arranged ? (w * PAGE_H) / PAGE_W : spread ? w * 1.414 : Math.min(availH, w * 1.72));
      setTwoUp(spread);
      setSize((s) => (s.w === w && s.h === h ? s : { w, h }));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [arranged]);

  /* ─────────── พลิกหน้า ─────────── */
  const per = twoUp ? 2 : 1;
  const total = pages?.length ?? 0;
  const sheetCount = Math.ceil(total / per);
  const maxSheet = Math.max(0, twoUp ? sheetCount : sheetCount - 1);
  const [sheet, setSheet] = useState(0);
  const [turning, setTurning] = useState<number | null>(null);
  useEffect(() => setSheet((s) => Math.min(s, maxSheet)), [maxSheet]);

  const to = useCallback(
    (next: number) =>
      setSheet((s) => {
        const n = Math.min(maxSheet, Math.max(0, next));
        if (n === s) return s;
        setTurning(n > s ? n - 1 : n);
        window.setTimeout(() => setTurning(null), 920);
        return n;
      }),
    [maxSheet],
  );
  const go = useCallback((dir: 1 | -1) => to(sheet + dir), [to, sheet]);
  /** หน้าที่เท่าไร → แผ่นที่เท่าไร */
  const sheetOf = useCallback((page: number) => (twoUp ? Math.ceil(page / 2) : page), [twoUp]);
  /** หน้าแรกและหน้าสุดท้ายที่เห็นอยู่ */
  const seen: [number, number] = twoUp ? [Math.max(0, sheet * 2 - 1), Math.min(total - 1, sheet * 2)] : [sheet, sheet];

  /** ขยายตัวอักษรแล้วเลขหน้าเปลี่ยนหมด จำย่อหน้าที่อ่านค้างไว้ แล้วเปิดกลับไปที่เดิม */
  const place = useRef<string | null>(null);
  const keyOf = useCallback(
    (p: PageOf): string[] => {
      if (p.kind === "own") return p.own.items.flatMap((i) => spanOf(i, shelfOf(book)) ?? []).map((f) => `${f.ch}/${f.line.id}`);
      if (p.kind === "opener") return [`บท ${p.ch}`];
      return p.kind === "text" ? p.blocks.flatMap((b) => (b.kind === "para" ? [b.key.replace(/\/\d+$/, "")] : [])) : [];
    },
    [book],
  );
  const resize = () => {
    place.current = pages?.slice(seen[0], seen[1] + 1).flatMap(keyOf)[0] ?? null;
    if (arranged) {
      setArranged(false);
      setZoom(1.15);
    } else if (book.design && zoom >= 1.4) setArranged(true);
    else setZoom(zoom >= 1.4 ? 1 : Math.round((zoom + 0.15) * 100) / 100);
  };
  useEffect(() => {
    if (!pages || !place.current) return;
    const page = pages.findIndex((p) => keyOf(p).includes(place.current!));
    place.current = null;
    if (page >= 0) setSheet(sheetOf(page));
  }, [pages, sheetOf, keyOf]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "PageDown") go(1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const touch = useRef<number | null>(null);

  /* ─────────── เสียง ─────────── */
  const tracks = useMemo(() => book.chapters.flatMap((c, ch) => c.stories.filter((s) => s.audioUrl && !s.again).map((s) => ({ ch, clipId: s.clipId!, url: s.audioUrl! }))), [book]);
  /** ข้อความแต่ละท่อนอยู่หน้าไหน ท่านพูดตอนวินาทีไหน */
  const cues = useMemo(() => {
    const at = (ch: number, clipId: string) => tracks.findIndex((t) => t.ch === ch && t.clipId === clipId);
    return (pages ?? [])
      .flatMap((p, page) =>
        p.kind === "own"
          ? p.own.items.flatMap((i) => {
              const f = spanOf(i, shelfOf(book));
              return f?.story.clipId ? [{ page, key: `${p.own.id}/${i.id}`, at: f.startMs, end: f.endMs, track: at(f.ch, f.story.clipId) }] : [];
            })
          : p.kind !== "text"
          ? []
          : p.blocks.flatMap((b) => (b.kind === "para" && b.clipId ? [{ page, key: b.key, at: b.startMs, end: b.endMs, track: at(p.ch, b.clipId) }] : [])),
      )
      // ย่อหน้าถูกย้ายไปไว้ตรงไหนก็ได้ แต่เสียงยังเดินตามเวลา
      .sort((a, b) => (arranged ? a.track - b.track || a.at - b.at : 0));
  }, [pages, tracks, book, arranged]);
  const audio = useRef<HTMLAudioElement>(null);
  const [track, setTrack] = useState(-1);
  const [key, setKey] = useState<string | null>(null);

  const start = useCallback(
    (i: number, ms: number) => {
      const a = audio.current;
      const t = tracks[i];
      if (!a || !t) return setTrack(-1);
      if (a.dataset.i !== String(i)) {
        a.dataset.i = String(i);
        a.src = t.url;
        // ยังไม่รู้ความยาวไฟล์ เลื่อนตอนนี้ Safari จะไม่จำ
        a.addEventListener("loadedmetadata", () => (a.currentTime = ms / 1000), { once: true });
      } else a.currentTime = ms / 1000;
      setTrack(i);
      void a.play().catch(() => setTrack(-1));
    },
    [tracks],
  );

  const live: Live = {
    key,
    clipId: track < 0 ? null : tracks[track].clipId,
    play: (ch, clipId, ms) => {
      const i = tracks.findIndex((t) => t.ch === ch && t.clipId === clipId);
      // กดปุ่มหรือย่อหน้าเดิมซ้ำ = หยุด
      const same = i === track && (ms === 0 || cues.find((c) => c.key === key)?.at === ms);
      if (same) audio.current?.pause();
      else start(i, ms);
    },
    jump: (page) => to(sheetOf(page)),
  };

  /** ปุ่มใหญ่: เล่นเรื่องแรกที่เห็นอยู่ แล้วต่อไปเรื่อย ๆ จนจบเล่ม */
  function toggle() {
    if (track >= 0) return audio.current?.pause();
    const c = cues.find((c) => c.page >= seen[0]) ?? cues[0];
    if (!c) return;
    const first = cues.find((x) => x.track === c.track) === c;
    start(c.track, first ? 0 : c.at);
    if (c.page > seen[1] || c.page < seen[0]) to(sheetOf(c.page));
  }

  function follow() {
    const a = audio.current!;
    const t = a.currentTime * 1000;
    const c = cues.findLast((c) => c.track === track && c.at <= t + 150);
    setKey(c && t <= c.end + 400 ? c.key : null);
    // พลิกตามเสียงไปข้างหน้าเท่านั้น ถ้าคนอ่านพลิกไปดูหน้าอื่นเองจะไม่ดึงกลับ
    if (c && c.page > seen[1] && c.page - seen[1] <= 2) to(sheetOf(c.page));
  }

  function ended() {
    setKey(null);
    const next = track + 1;
    if (next >= tracks.length) return setTrack(-1);
    const page = cues.find((c) => c.track === next)?.page;
    if (page !== undefined && (page < seen[0] || page > seen[1])) to(sheetOf(page));
    start(next, 0);
  }

  /* ─────────── พิมพ์ ─────────── */
  // กด Ctrl+P เองก็ต้องได้เล่ม ไม่ใช่หน้าเปล่า
  useEffect(() => {
    const ready = () => flushSync(() => setPrinting("ready"));
    window.addEventListener("beforeprint", ready);
    return () => window.removeEventListener("beforeprint", ready);
  }, []);

  async function print() {
    setPrinting("wait");
    // ลายเสียงต้องวาดเสร็จก่อน เน็ตช้าเกิน 12 วินาทีก็พิมพ์โดยไม่มีลายเสียง
    const waves = book.chapters.flatMap((c) => (c.quote ? [envelope(c.quote.audioUrl)] : []));
    await Promise.race([Promise.allSettled(waves), new Promise((r) => setTimeout(r, 12_000))]);
    flushSync(() => setPrinting("ready"));
    await Promise.allSettled([...document.querySelectorAll<HTMLImageElement>(".book-print img")].map((i) => i.decode()));
    await new Promise((r) => setTimeout(r, 150));
    window.print();
  }

  // มาจากปุ่มพิมพ์ในหน้าจัดเล่ม (/book/…#print)
  useEffect(() => {
    if (!pages || window.location.hash !== "#print") return;
    window.history.replaceState(null, "", window.location.pathname);
    void print();
  });

  const [shared, setShared] = useState(false);
  const share = async () => {
    const url = window.location.href;
    // มือถือส่วนใหญ่มีแผ่นแชร์ของระบบ (LINE, Messenger) ใช้อันนั้นก่อน ไม่มีค่อยคัดลอกลิงก์
    if (navigator.share) return void (await navigator.share({ title: `${book.elderName} — ${book.title}`, url }).catch(() => {}));
    await navigator.clipboard?.writeText(url);
    setShared(true);
    window.setTimeout(() => setShared(false), 2000);
  };

  const tool =
    "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-paper-400 bg-paper-50 px-3 text-[16px] font-medium text-earth-900 transition hover:border-gold-500 hover:bg-gold-200 sm:px-4";
  const arrow = "grid h-14 w-14 shrink-0 place-items-center rounded-full border border-paper-400 bg-paper-50 text-earth-900 transition hover:border-gold-500 disabled:opacity-30";

  const face = (i: number) =>
    pages?.[i] && <Face page={pages[i]} no={i} book={book} pages={pages} m={m} mode="screen" clipUrl={clipUrl} twoUp={twoUp} live={live} />;
  const label = sheet === 0 ? "ปก" : seen[1] === total - 1 && !twoUp ? "ปกหลัง" : `หน้า ${[...new Set(seen)].filter((n) => n < total - 1).join("–") || total - 2}`;

  return (
    <>
      <div className="book-reader bookshelf flex min-h-dvh flex-col">
        <audio
          ref={audio}
          preload="none"
          className="hidden"
          onTimeUpdate={follow}
          onEnded={ended}
          onPause={(e) => {
            if (e.currentTarget.ended) return;
            setTrack(-1);
            setKey(null);
          }}
        />
        <Measure ref={measure} book={book} m={m} mode="screen" />
        {ripper}

        {/* ── แถบบน ── */}
        <div className="flex items-center justify-between gap-2 px-3 pt-3 sm:gap-3 sm:px-7 sm:pt-4">
          <div className="flex min-w-0 items-center gap-2">
            <Link href={backHref} aria-label="กลับ" className={clsx(tool, "shrink-0 !px-0")}>
              <ArrowLeft size={18} />
            </Link>
            <div className="min-w-0">
              <p className="truncate text-[18px] leading-snug font-bold text-earth-900">{book.elderName}</p>
              <p className="truncate text-[15px] leading-snug text-earth-700">{book.title}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" onClick={resize} aria-label={arranged ? "อ่านแบบตัวใหญ่" : "เปลี่ยนขนาดตัวอักษร"} className={tool}>
              <span className="text-[15px]">ก</span>
              <span className="text-[21px]">ก</span>
            </button>
            {editHref && (
              <Link href={editHref} className={tool} aria-label="จัดเล่มและใส่รูป">
                <ImagePlus size={18} />
                <span className="hidden md:inline">จัดเล่ม</span>
              </Link>
            )}
            <button type="button" onClick={share} className={tool} aria-label="แชร์หนังสือ">
              <Share2 size={18} />
              <span className="hidden md:inline">{shared ? "คัดลอกลิงก์แล้ว" : "แชร์"}</span>
            </button>
            <button type="button" onClick={print} disabled={printing === "wait"} className={clsx(tool, editHref && "max-sm:hidden")} aria-label="พิมพ์หรือบันทึกเป็น PDF">
              {printing === "wait" ? <Loader2 size={18} className="animate-spin" /> : <Printer size={18} />}
              <span className="hidden md:inline">พิมพ์</span>
            </button>
          </div>
        </div>

        {/* ── เวที ── */}
        <div
          ref={stage}
          onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - (touch.current ?? e.changedTouches[0].clientX);
            if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1);
            touch.current = null;
          }}
          className="flex flex-1 items-center justify-center overflow-x-clip px-3 py-4 sm:px-7 sm:py-5"
        >
          {pages ? (
            <div
              className={clsx("book", !twoUp && "book--single", twoUp && sheet === 0 && "book--closed", twoUp && sheet === maxSheet && "book--finished")}
              style={{ width: size.w * per, height: size.h }}
              /*
               * กดพื้นที่ว่างของหน้ากระดาษ = พลิกหน้า · กดย่อหน้าหรือปุ่ม = ฟังเสียง
               * คีย์บอร์ดและ screen reader ใช้ปุ่มลูกศรด้านล่างกับปุ่มลูกศรบนแป้นได้อยู่แล้ว
               */
              onClick={(e) => {
                if ((e.target as Element).closest("button, a, [data-audio]")) return;
                const r = e.currentTarget.getBoundingClientRect();
                go(e.clientX < r.left + r.width / 2 ? -1 : 1);
              }}
            >
              <div className="book__spine" />
              {Array.from({ length: sheetCount }, (_, i) => {
                const flipped = i < sheet;
                // แผ่นที่กำลังพลิกต้องอยู่บนสุดเสมอ ไม่งั้นจะมุดใต้กองกระดาษ
                const z = turning === i ? 400 : flipped ? i + 1 : sheetCount - i;
                // เล่มหนาหลายสิบหน้า วาดเฉพาะแผ่นใกล้ ๆ มือถือจะได้ไม่หน่วง
                const near = Math.abs(i - sheet) <= 2 || turning === i;
                return (
                  <div key={i} className={clsx("sheet", flipped && "sheet--flipped")} style={{ zIndex: z, width: size.w, left: twoUp ? size.w : 0 }}>
                    <div className="sheet__face sheet__face--front">{near && face(i * per)}</div>
                    <div className="sheet__face sheet__face--back">{near && twoUp && face(i * per + 1)}</div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-earth-700">กำลังจัดหน้าหนังสือ…</p>
          )}
        </div>

        {/* ── แถบล่าง: ปุ่มทองปุ่มเดียวคือเสียงท่าน ── */}
        <div className="flex items-center justify-center gap-3 px-3 pb-5 sm:gap-5 sm:pb-6">
          <button type="button" onClick={() => go(-1)} disabled={sheet === 0} aria-label="หน้าก่อนหน้า" className={arrow}>
            <ChevronLeft size={26} />
          </button>
          {tracks.length > 0 && (
            <button type="button" onClick={toggle} className="btn-warm inline-flex h-14 min-w-44 items-center justify-center gap-2.5 rounded-full px-6 text-lg font-medium">
              {track >= 0 ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
              {track >= 0 ? "หยุด" : "ฟังท่านเล่า"}
            </button>
          )}
          <button type="button" onClick={() => go(1)} disabled={sheet >= maxSheet} aria-label="หน้าถัดไป" className={arrow}>
            <ChevronRight size={26} />
          </button>
        </div>
        <p className="-mt-3 pb-3 text-center text-[15px] text-earth-700 tabular-nums" aria-live="polite">
          {total ? label : ""}
        </p>
      </div>

      {printing === "ready" && (book.design ? ownPages && <Paper pages={ownPages} book={book} clipUrl={clipUrl} /> : <PrintBook book={book} clipUrl={clipUrl} />)}
    </>
  );
}

function PrintBook({ book, clipUrl }: { book: Book; clipUrl: string }) {
  const [pages, measure] = usePages(book, A5);
  return (
    <Paper pages={pages ?? []} book={book} clipUrl={clipUrl}>
      <Measure ref={measure} book={book} m={A5} mode="print" />
    </Paper>
  );
}

function Paper({ pages, book, clipUrl, children }: { pages: PageOf[]; book: Book; clipUrl: string; children?: React.ReactNode }) {
  return (
    <div className="book-print" aria-hidden>
      <style>{"@page{size:A5;margin:0}"}</style>
      {children}
      {pages.map((p, i) => (
        <div key={i} className="book-print__page">
          <Face page={p} no={i} book={book} pages={pages} m={A5} mode="print" clipUrl={clipUrl} twoUp />
        </div>
      ))}
    </div>
  );
}
