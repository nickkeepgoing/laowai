"use client";

/**
 * เครื่องอ่านหนังสือชีวิต — เปิดทีละหน้าเหมือนหนังสือจริง
 *
 * ทำไมไม่ปล่อยให้เลื่อนยาวแบบเดิม:
 * สิ่งที่ครอบครัวจ่ายเงินซื้อคือ "ของที่ระลึก" ไม่ใช่ไฟล์เอกสาร
 * ความรู้สึกตอนเปิดหน้าแรกจึงเป็นส่วนหนึ่งของสินค้า ไม่ใช่ของตกแต่ง
 *
 * วิธีทำให้พลิกได้จริง (sheet model):
 *   กระดาษ 1 แผ่นมีสองหน้า — หน้าขวาของคู่ที่ n และหน้าซ้ายของคู่ที่ n+1
 *   พลิกแผ่น = หมุน rotateY(-180deg) รอบสัน แล้วหน้าหลังจะไปอยู่ทางซ้าย
 *   เรียงลำดับทับกันด้วย z-index: แผ่นที่ยังไม่พลิกเรียงจากบนลงล่างทางขวา
 *   แผ่นที่พลิกแล้วเรียงสะสมทางซ้าย
 *
 * บนมือถือใช้ 1 หน้าต่อแผ่น (หลังเป็นกระดาษเปล่า) เพราะสองหน้าคู่จะเล็กจนอ่านไม่ออก
 *
 * ⚠️ QR แสดงเฉพาะตอนพิมพ์ บนจอใช้ปุ่มฟังเสียงแทน
 *    เพราะไม่มีใครสแกน QR บนจอตัวเองได้ และการกดฟังได้ทันทีคือจุดขายของเรา
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Headphones, Pause, Play, Printer, Share2, Volume2 } from "lucide-react";
import QRBox from "@/components/QRBox";
import "../book.css";

export type ReaderParagraph = {
  id: string;
  text: string;
  /** ไฟล์เสียงต้นฉบับของย่อหน้านี้ — ไม่มีได้ถ้าคลิปถูกลบไปแล้ว */
  audioUrl?: string | null;
  startMs?: number;
};

export type BookReaderProps = {
  elderName: string;
  relation: string;
  chapterTitle: string;
  paragraphs: ReaderParagraph[];
  /** ลิงก์ฟังเสียงทั้งบท ใช้ทำ QR หน้าสุดท้าย */
  chapterUrl: string;
  /** ปุ่มกลับ — คนในครอบครัวกลับไปคลัง คนที่ได้ลิงก์มากลับหน้าแรก */
  backHref?: string;
  /** หนังสือตัวอย่างที่ยังใช้ไฟล์เสียงทดสอบ — ห้ามบอกว่าเป็นเสียงจริง */
  sample?: boolean;
};

/** ชนิดของหน้าในเล่ม */
type Page =
  | { kind: "cover" }
  | { kind: "dedication" }
  | { kind: "chapter" }
  | { kind: "text"; items: ReaderParagraph[]; first: boolean }
  | { kind: "end" }
  | { kind: "colophon" };

export default function BookReader({
  elderName,
  relation,
  chapterTitle,
  paragraphs,
  chapterUrl,
  backHref = "/",
  sample = false,
}: BookReaderProps) {
  /** ขนาดตัวอักษรที่ผู้อ่านเลือก — ผู้สูงอายุอ่านเองบ่อย ต้องขยายได้ */
  // เริ่มที่ขนาดกลาง คนอ่านส่วนใหญ่วัยกลางคนขึ้นไป ปุ่ม ก ก ปรับเล็กหรือใหญ่กว่านี้ได้
  const [zoom, setZoom] = useState(1.15);
  const [twoUp, setTwoUp] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pageSize, setPageSize] = useState({ w: 420, h: 594 });
  const [textPages, setTextPages] = useState<ReaderParagraph[][] | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);

  /* ─────────── ขนาดหน้า: อิงสัดส่วน A5 (1 : 1.414) ─────────── */
  useLayoutEffect(() => {
    setMounted(true);
    const fit = () => {
      const el = stageRef.current;
      if (!el) return;
      // หัก padding ของเวที ไม่งั้นหน้ากระดาษกว้างเกินที่จริงแล้วเบี้ยวไปทางขวา
      const cs = getComputedStyle(el);
      const availW = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      // เผื่อที่ให้แถบเครื่องมือบนและปุ่มล่าง
      const availH = Math.max(380, window.innerHeight - 196);
      const spread = window.innerWidth >= 900;
      setTwoUp(spread);

      // ความกว้างที่หน้าหนึ่งหน้าใช้ได้ (ถ้าเปิดคู่ต้องหารสอง)
      const maxW = spread ? availW / 2 : availW;
      let h = availH;
      let w = h / 1.414;
      if (w > maxW) {
        w = maxW;
        h = w * 1.414;
      }
      setPageSize({ w: Math.floor(w), h: Math.floor(h) });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  /* ─────────── สัดส่วนตัวอักษรและขอบกระดาษ ───────────
   *
   * ⚠️ ค่าทุกตัวในนี้ต้องถูกใช้ "ทั้งตอนวัดและตอนแสดงผล"
   *
   * บั๊กที่เคยเกิด: ตอนแสดงผลใช้ clamp() ที่อิง vw แต่ตอนวัดคำนวณจากความกว้างหน้า
   * สองค่านี้ไม่เท่ากัน ข้อความจริงจึงสูงกว่าที่วัดไว้ แล้วล้นทะลุขอบล่างไปทับเลขหน้า
   * ทางแก้คือคำนวณเป็นตัวเลขที่เดียว แล้วส่งเข้าทั้งสองที่ด้วย inline style
   *
   * สัดส่วนขอบใช้แบบหนังสือจริง: ล่างมากกว่าบน เพื่อให้มีที่หายใจและวางเลขหน้า
   */
  const type = useMemo(() => {
    const { w, h } = pageSize;
    // ขั้นต่ำ 15px ไม่ใช่ 13 — หนังสือเล่มนี้มีผู้สูงอายุเป็นคนอ่านด้วย
    // ยอมให้พลิกหน้าบ่อยขึ้น ดีกว่าให้ท่านต้องเพ่ง
    const fs = Math.round(Math.min(17, Math.max(15, w * 0.034)) * zoom * 10) / 10;
    const padX = Math.round(Math.min(58, Math.max(24, w * 0.112)));
    const padTop = Math.round(padX * 1.12);
    const padBottom = Math.round(padX * 1.55); // เผื่อที่ให้เลขหน้า
    return {
      fs,
      lh: 1.95,
      /** ระยะห่างระหว่างย่อหน้า — น้อยกว่าของเดิม เพราะมีการย่อหน้าช่วยแบ่งแล้ว */
      gap: Math.round(fs * 0.62),
      /** ย่อหน้าแบบหนังสือ: ร่นบรรทัดแรกเข้ามา */
      indent: Math.round(fs * 1.7),
      padX,
      padTop,
      padBottom,
      colW: w - padX * 2,
      /* เผื่อที่ไว้ประมาณหนึ่งบรรทัดครึ่ง ไม่อัดย่อหน้าจนเต็มขอบพอดีเป๊ะ
       * เพราะการวัดกับการ render คลาดกันได้ระดับเศษพิกเซล
       * ถ้าเต็มพอดีแล้วคลาดนิดเดียว บรรทัดสุดท้ายจะทะลุลงไปทับเลขหน้า
       * และหน้าที่แน่นจนชิดขอบล่างก็อ่านแล้วอึดอัดอยู่แล้ว */
      usableH: h - padTop - padBottom - Math.round(fs * 1.95 * 1.5),
      /** ความสูงของหัวบทบนหน้าแรกของเนื้อเรื่อง */
      headH: Math.round(fs * 1.4 + fs * 1.6),
    };
  }, [pageSize, zoom]);

  /* ─────────── แบ่งหน้าโดย "วัดความสูงจริง" ───────────
   * ไม่ใช้การเดาจากจำนวนตัวอักษร เพราะภาษาไทยตัดบรรทัดไม่เท่ากัน
   * ย่อหน้าหนึ่งห้ามถูกผ่าครึ่ง เพราะปุ่มฟังเสียงผูกกับย่อหน้า
   */
  useLayoutEffect(() => {
    const box = measureRef.current;
    if (!box) return;
    const kids = Array.from(box.children) as HTMLElement[];
    if (kids.length !== paragraphs.length) return;

    const out: ReaderParagraph[][] = [];
    let cur: ReaderParagraph[] = [];
    let used = type.headH; // หน้าแรกของเนื้อเรื่องมีหัวบทกินที่อยู่

    kids.forEach((el, i) => {
      const hgt = el.getBoundingClientRect().height + type.gap;
      if (cur.length > 0 && used + hgt > type.usableH) {
        out.push(cur);
        cur = [];
        used = 0;
      }
      cur.push(paragraphs[i]);
      used += hgt;
    });
    if (cur.length) out.push(cur);
    setTextPages(out.length ? out : [[]]);
  }, [paragraphs, type]);

  /* ─────────── ประกอบหน้าทั้งเล่ม ─────────── */
  const pages = useMemo<Page[]>(() => {
    const body: Page[] =
      textPages?.map((items, i) => ({ kind: "text" as const, items, first: i === 0 })) ?? [];
    const list: Page[] = [
      { kind: "cover" },
      { kind: "dedication" },
      { kind: "chapter" },
      ...body,
      { kind: "end" },
    ];
    // เปิดคู่ต้องมีจำนวนหน้าเป็นเลขคู่ — เติมหน้า "เกี่ยวกับเล่มนี้" ก่อนหน้าสุดท้าย แทนหน้าเปล่าที่ผู้ทดสอบงงว่าหน้าหาย
    if (twoUp && list.length % 2 !== 0) list.splice(list.length - 1, 0, { kind: "colophon" });
    return list;
  }, [textPages, twoUp]);

  const perSheet = twoUp ? 2 : 1;
  const sheetTotal = Math.ceil(pages.length / perSheet);
  // ที่คู่มีตำแหน่งพลิกเกินจำนวนแผ่น 1 ตำแหน่ง (หนังสือที่อ่านจบแล้ว)
  // ที่หน้าเดียวตำแหน่งสุดท้ายคือแผ่นสุดท้าย
  const maxSheet = twoUp ? sheetTotal : sheetTotal - 1;

  const [sheet, setSheet] = useState(0);
  const [turning, setTurning] = useState<number | null>(null);

  useEffect(() => {
    setSheet((s) => Math.min(s, Math.max(0, maxSheet)));
  }, [maxSheet]);

  const go = useCallback(
    (dir: 1 | -1) => {
      setSheet((s) => {
        const next = s + dir;
        if (next < 0 || next > maxSheet) return s;
        setTurning(dir === 1 ? s : next);
        window.setTimeout(() => setTurning(null), 920);
        return next;
      });
    },
    [maxSheet]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "PageDown") go(1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  // ปัดนิ้วบนมือถือ
  const touch = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => (touch.current = e.touches[0].clientX);
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touch.current === null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1);
    touch.current = null;
  };

  /* ─────────── เสียง ─────────── */
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState<string | null>(null);

  const play = (p: ReaderParagraph) => {
    const el = audioRef.current;
    if (!el || !p.audioUrl) return;
    if (playing === p.id) {
      el.pause();
      setPlaying(null);
      return;
    }
    if (el.src !== p.audioUrl) el.src = p.audioUrl;
    el.currentTime = (p.startMs ?? 0) / 1000;
    void el.play();
    setPlaying(p.id);
  };

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const stop = () => setPlaying(null);
    el.addEventListener("ended", stop);
    el.addEventListener("pause", stop);
    return () => {
      el.removeEventListener("ended", stop);
      el.removeEventListener("pause", stop);
    };
  }, []);

  // เปลี่ยนหน้าแล้วให้เสียงหยุด ไม่งั้นเสียงจากหน้าก่อนจะค้างเล่นต่อ
  useEffect(() => {
    audioRef.current?.pause();
  }, [sheet]);

  const tool =
    "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-paper-400 bg-paper-50 px-4 text-[16px] font-medium text-earth-900 transition hover:border-gold-500 hover:bg-gold-200";

  const [shared, setShared] = useState(false);
  const share = async () => {
    const url = window.location.href;
    // มือถือส่วนใหญ่มีแผ่นแชร์ของระบบ (LINE, Messenger) ใช้อันนั้นก่อน ไม่มีค่อยคัดลอกลิงก์
    if (navigator.share) {
      await navigator.share({ title: `${elderName} — ${chapterTitle}`, url }).catch(() => {});
      return;
    }
    await navigator.clipboard?.writeText(url);
    setShared(true);
    window.setTimeout(() => setShared(false), 2000);
  };

  /* ขอบกระดาษ — ต้องมาจาก type ชุดเดียวกับที่ใช้ตอนวัดความสูง */
  const pageStyle: React.CSSProperties = {
    paddingLeft: type.padX,
    paddingRight: type.padX,
    paddingTop: type.padTop,
    paddingBottom: type.padBottom,
  };

  const playSize = Math.min(36, type.padX - 7);

  /* ─────────── ส่วนแสดงผลของหน้าแต่ละชนิด ─────────── */
  const renderPage = (page: Page, index: number) => {
    const no = index + 1;
    if (page.kind === "cover") {
      return (
        <div className="page cover items-center justify-center text-center" style={pageStyle}>
          <p className="text-[15px] tracking-[0.2em] text-gold-300">เล่าไว้</p>
          {/* ยังไม่มีระบบอัปโหลดรูป ใช้อักษรแรกของชื่อในกรอบวงกลมแทนรูปท่าน */}
          <span className="mt-7 grid h-20 w-20 place-items-center rounded-full border-2 border-gold-300/60 font-serif text-4xl text-[#f0e4cc]">
            {elderName.slice(0, 1)}
          </span>
          <h1 className="cover__title mt-6 font-serif text-[clamp(28px,6.4vw,44px)] leading-tight">
            {elderName}
          </h1>
          {relation && <p className="mt-3 text-[17px] text-[#e8d9ba]">{relation}</p>}
          <p className="mt-10 font-serif text-[clamp(19px,3.4vw,24px)] text-[#e8d9ba]">
            {chapterTitle}
          </p>
          <div className="cover__rule mt-9 w-full" />
          <p className="mt-7 text-[15px] leading-relaxed text-[#dccba6]">
            เรื่องเล่าด้วยเสียงของท่านเอง
          </p>
        </div>
      );
    }

    if (page.kind === "dedication") {
      return (
        <div className="page items-center justify-center text-center" style={pageStyle}>
          <p className="font-serif text-[clamp(16px,3.4vw,22px)] leading-[2] text-[#4a3c2a]">
            วันที่อยากฟัง
            <br />
            อาจไม่ใช่วันที่ยังได้ฟัง
          </p>
          <div className="mx-auto my-9 h-px w-12 bg-[#cbb79a]" />
          <p className="max-w-[80%] text-[15px] leading-[1.9] text-[#574634]">
            หนังสือเล่มนี้เกิดจากการที่มีคนในครอบครัวนั่งลงฟัง<span className="inline-block">{elderName}</span>เล่า
            แล้วเก็บทุกถ้อยคำไว้ตามที่ท่านพูดจริง
          </p>
          <p className="mt-8 text-[16px] font-medium text-[#8f6415]">กดย่อหน้าไหนก็ได้ เพื่อฟังเสียงท่าน</p>
          <span className="page__no">{no}</span>
        </div>
      );
    }

    if (page.kind === "chapter") {
      return (
        <div className="page items-center justify-center text-center" style={pageStyle}>
          <p className="text-[15px] text-[#6b5945]">บทที่หนึ่ง</p>
          <h2 className="mt-7 font-serif text-[clamp(22px,4.6vw,32px)] leading-snug text-[#241d14]">
            {chapterTitle}
          </h2>
          <div className="mt-8 h-[2px] w-14 rounded-full bg-gradient-to-r from-[#f0cd7c] to-[#b0822f]" />
          <p className="mt-8 text-[15px] text-[#6b5945]">{paragraphs.length} ย่อหน้า</p>
          <span className="page__no">{no}</span>
        </div>
      );
    }

    if (page.kind === "text") {
      return (
        <div className="page" style={pageStyle}>
          {page.first && (
            <h3
              className="shrink-0 font-serif text-[#4a3c2a]"
              style={{
                fontSize: type.fs * 1.16,
                lineHeight: 1.4,
                marginBottom: type.fs * 1.6,
              }}
            >
              {chapterTitle}
            </h3>
          )}
          <div className="min-h-0 flex-1">
            {page.items.map((p, i) => {
              const can = Boolean(p.audioUrl);
              const on = playing === p.id;
              // ย่อหน้าแรกของบทไม่ร่น ตามธรรมเนียมหนังสือ · ไม่ใช้อักษรตัวโต เพราะมันฉีกพยางค์ไทย ("บ้" กับ "านหลังแรก")
              const lead = page.first && i === 0;
              return (
                <div key={p.id} className="group relative" style={{ marginBottom: type.gap }}>
                  <p
                    onClick={() => can && play(p)}
                    data-audio={can || undefined}
                    className={clsx(
                      "font-serif text-[#241d14] transition-colors",
                      can && "cursor-pointer hover:text-[#5b4420]",
                      on && "rounded-md bg-[#f6e7c4] text-[#3d2c12] shadow-[0_0_0_4px_#f6e7c4]"
                    )}
                    style={{
                      fontSize: type.fs,
                      lineHeight: type.lh,
                      textIndent: lead ? 0 : type.indent,
                      textAlignLast: "left",
                    }}
                  >
                    {p.text}
                  </p>
                  {/* ปุ่มฟังเสียงวางไว้ใน "ขอบกระดาษ" ไม่ใช่ในคอลัมน์ข้อความ
                      เหตุผลสองข้อ: ไม่บังตัวหนังสือ และไม่กินความสูง
                      ถ้ามันกินความสูง การคำนวณแบ่งหน้าจะคลาดทันที แล้วข้อความจะล้นหน้า */}
                  {can && (
                    <button
                      type="button"
                      onClick={() => play(p)}
                      aria-label={on ? "หยุดเสียง" : "ฟังเสียงของท่านในย่อหน้านี้"}
                      className={clsx(
                        "absolute grid place-items-center rounded-full transition",
                        on
                          ? "bg-[#e3b254] text-[#2c2110] opacity-100"
                          : // เห็นตลอดแบบจาง ๆ — ของเดิมโผล่เฉพาะตอนชี้เมาส์ บนมือถือจึงไม่มีใครรู้ว่าย่อหน้ากดฟังได้
                            "bg-[#eadcc0] text-[#5b4420] hover:bg-[#e3cfa3]"
                      )}
                      style={{
                        // เต็มขอบกระดาษเท่าที่มี (มือถือราว 32px) กดด้วยนิ้วได้โดยไม่ทับตัวหนังสือ
                        left: -(playSize + 4),
                        top: Math.round((type.fs * type.lh - playSize) / 2),
                        width: playSize,
                        height: playSize,
                      }}
                    >
                      {on ? <Pause size={14} /> : <Play size={14} />}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <span className="page__no">{no}</span>
        </div>
      );
    }

    if (page.kind === "end") {
      return (
        <div className="page items-center justify-center text-center" style={pageStyle}>
          <h3 className="font-serif text-[clamp(16px,3.2vw,21px)] text-[#241d14]">
            ฟังเสียงของ{elderName}
          </h3>
          <p className="mt-2.5 max-w-[78%] text-[15px] leading-[1.85] text-[#574634]">
            {sample ? (
              "สแกนเพื่อลองฟัง บทตัวอย่างนี้ยังใช้ไฟล์เสียงทดสอบ"
            ) : (
              <>
                สแกนเพื่อฟังเสียงจริงที่ท่านเล่าเรื่องในบทนี้
                <br />
                เสียงนี้ไม่ได้สังเคราะห์ขึ้น เป็นเสียงของท่านเอง
              </>
            )}
          </p>
          <div className="mt-6">
            <QRBox value={chapterUrl} size={Math.min(124, Math.floor(pageSize.w * 0.34))} />
          </div>
          <p className="mt-8 text-[14px] leading-relaxed text-[#6b5945]">
            จัดทำด้วย เล่าไว้
            <br />
            ครอบครัวตรวจและยืนยันเนื้อหาทุกย่อหน้าแล้ว
          </p>
          <span className="page__no">{no}</span>
        </div>
      );
    }

    if (page.kind === "colophon") {
      return (
        <div className="page items-center justify-center text-center" style={pageStyle}>
          <p className="text-[15px] text-[#6b5945]">เกี่ยวกับเล่มนี้</p>
          <p className="mt-6 max-w-[80%] text-[15px] leading-[1.9] text-[#574634]">
            ทุกย่อหน้าเรียบเรียงจากถ้อยคำที่<span className="inline-block">{elderName}</span>พูดจริง และครอบครัวตรวจทานแล้วก่อนพิมพ์
          </p>
          <p className="mt-6 text-[15px] text-[#6b5945]">{paragraphs.length} ย่อหน้า · กดย่อหน้าใดก็ได้เพื่อฟังเสียง</p>
          <span className="page__no">{no}</span>
        </div>
      );
    }

    return <div className="page" style={pageStyle} />;
  };

  /* ─────────── ประกอบแผ่นกระดาษ ─────────── */
  const sheets = useMemo(() => {
    const out: { front: Page; back: Page | null }[] = [];
    for (let i = 0; i < pages.length; i += perSheet) {
      out.push({ front: pages[i], back: perSheet === 2 ? (pages[i + 1] ?? null) : null });
    }
    return out;
  }, [pages, perSheet]);

  const bookW = twoUp ? pageSize.w * 2 : pageSize.w;
  const atStart = sheet === 0;
  const atEnd = sheet >= maxSheet;
  // เลขหน้าที่กำลังเห็นจริง ๆ (ที่คู่เห็นสองหน้า)
  const leftNo = twoUp && sheet > 0 ? 2 * sheet : null;
  const rightNo = twoUp ? (2 * sheet + 1 <= pages.length ? 2 * sheet + 1 : null) : sheet + 1;
  const shownLabel = [leftNo, rightNo].filter(Boolean).join("–") || String(pages.length);

  return (
    <div className="book-reader bookshelf flex min-h-screen flex-col">
      <audio ref={audioRef} preload="none" className="hidden" />

      {/* กล่องวัดความสูง — ต้องเหมือนหน้าจริงทุกค่า ไม่งั้นแบ่งหน้าผิดแล้วข้อความล้น */}
      <div
        ref={measureRef}
        className="measure font-serif"
        style={{
          width: type.colW,
          fontSize: type.fs,
          lineHeight: type.lh,
        }}
        aria-hidden
      >
        {paragraphs.map((p, i) => (
          <p key={p.id} style={{ textIndent: i === 0 ? 0 : type.indent }}>
            {p.text}
          </p>
        ))}
      </div>

      {/* ── แถบบน ── */}
      <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href={backHref}
            aria-label="กลับ"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-paper-400 bg-paper-50 text-earth-900 transition hover:border-gold-500 hover:bg-gold-200"
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="min-w-0">
            <p className="truncate text-[18px] leading-snug font-bold text-earth-900">{elderName}</p>
            <p className="truncate text-[15px] leading-snug text-earth-700">{chapterTitle}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => (z >= 1.3 ? 1 : Math.round((z + 0.15) * 100) / 100))}
            aria-label="เปลี่ยนขนาดตัวอักษร"
            className={tool}
          >
            <span className="font-serif text-[15px]">ก</span>
            <span className="font-serif text-[21px]">ก</span>
          </button>
          <a href={chapterUrl} className={tool} aria-label="ฟังเสียงทั้งบทต่อเนื่อง">
            <Headphones size={18} />
            <span className="hidden sm:inline">ฟังทั้งบท</span>
          </a>
          <button type="button" onClick={share} className={tool} aria-label="แชร์หนังสือ">
            <Share2 size={18} />
            <span className="hidden sm:inline">{shared ? "คัดลอกลิงก์แล้ว" : "แชร์"}</span>
          </button>
          <button type="button" onClick={() => window.print()} className={clsx(tool, "max-sm:hidden")} aria-label="สั่งพิมพ์เล่มจริง">
            <Printer size={18} />
            <span className="hidden sm:inline">พิมพ์</span>
          </button>
        </div>
      </div>

      {/* ── เวที ── */}
      <div
        ref={stageRef}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="flex flex-1 items-center justify-center overflow-x-clip px-3 py-6 sm:px-7"
      >
        {mounted && textPages ? (
          <div
            className={clsx("book", !twoUp && "book--single", twoUp && sheet === 0 && "book--closed",
              twoUp && sheet === maxSheet && "book--finished")}
            style={{ width: bookW, height: pageSize.h }}
            /*
             * กดพื้นที่ว่างของหน้ากระดาษ = พลิกหน้า · กดย่อหน้าหรือปุ่ม = ฟังเสียง
             * ของเดิมเป็นปุ่มใสสองอันวางทับทั้งหน้า กดย่อหน้าแล้วจึงพลิกหน้าแทนที่จะได้ยินเสียงท่าน
             * คีย์บอร์ดและ screen reader ใช้ปุ่มลูกศรด้านล่างกับปุ่มลูกศรบนแป้นได้อยู่แล้ว
             */
            onClick={(e) => {
              if ((e.target as Element).closest("button, a, [data-audio]")) return;
              const r = e.currentTarget.getBoundingClientRect();
              go(e.clientX < r.left + r.width / 2 ? -1 : 1);
            }}
          >
            <div className="book__spine" />

            {sheets.map((s, i) => {
              const flipped = i < sheet;
              // แผ่นที่กำลังพลิกต้องอยู่บนสุดเสมอ ไม่งั้นจะมุดใต้กองกระดาษ
              const z = turning === i ? 400 : flipped ? i + 1 : sheets.length - i;
              return (
                <div
                  key={i}
                  className={clsx("sheet", flipped && "sheet--flipped")}
                  style={{
                    zIndex: z,
                    width: pageSize.w,
                    left: twoUp ? pageSize.w : 0,
                  }}
                >
                  <div className="sheet__face sheet__face--front">{renderPage(s.front, i * perSheet)}</div>
                  <div className="sheet__face sheet__face--back">
                    {s.back ? renderPage(s.back, i * perSheet + 1) : <div className="page" style={pageStyle} />}
                  </div>
                </div>
              );
            })}

          </div>
        ) : (
          <p className="text-earth-700">กำลังจัดหน้าหนังสือ…</p>
        )}
      </div>

      {/* ── แถบล่าง ── */}
      <div className="flex items-center justify-center gap-5 pb-7">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={atStart}
          aria-label="หน้าก่อนหน้า"
          className="btn-warm grid h-14 w-14 place-items-center rounded-full transition disabled:opacity-30"
        >
          <ChevronLeft size={26} />
        </button>

        <div className="text-center">
          <p className="text-[16px] font-semibold text-earth-900 tabular-nums">
            {shownLabel} / {pages.length}
          </p>
          {playing ? (
            <button
              type="button"
              onClick={() => audioRef.current?.pause()}
              className="mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#e3b254] px-4 text-[15px] font-medium text-[#2c2110]"
            >
              <Pause size={14} /> หยุดเสียง{elderName}
            </button>
          ) : (
            <p className="mt-0.5 flex items-center justify-center gap-1.5 text-[16px] text-earth-800">
              <Volume2 size={16} />
              กดย่อหน้าเพื่อฟังเสียง
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => go(1)}
          disabled={atEnd}
          aria-label="หน้าถัดไป"
          className="btn-warm grid h-14 w-14 place-items-center rounded-full transition disabled:opacity-30"
        >
          <ChevronRight size={26} />
        </button>
      </div>
    </div>
  );
}
