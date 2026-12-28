"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, ChevronLeft, ChevronRight, Mic, Pause, Play } from "lucide-react";
import { DEMO_BOOK } from "@/lib/chrome";
import { Phrases } from "@/components/layout";

export type HeroPhoto = { img: string; pos: [number, number]; alt: string; topicId: string; topic: string; text: string };

const PITCH = 14; // ระยะต่อหนึ่งแท่งเสียง (px)
const HOLD = 7000; // ค้างแต่ละภาพให้ทันอ่านคำถาม (ms)
const GLIDE = 2600; // เวลาเลื่อนไปภาพถัดไป (ms)
const SEEN = "laowai_hero_seen";
const mod = (n: number, m: number) => ((n % m) + m) % m;
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * จอแรก — แถบคลื่นเสียงที่บานออกเป็นภาพถ่าย
 *
 * แท่งเสียงทุกแท่งเป็นช่องมองเห็นภาพข้างหลัง ช่วงกลางจอแท่งยืดเต็มและชิดกันจนเป็นภาพ
 * พ้นกลางจอไปก็หุบกลับเป็นคลื่นเสียง คือสิ่งที่เว็บนี้ทำ: เสียงของท่านกลายเป็นเรื่องที่มองเห็น
 *
 * เข้ามาครั้งแรกเลื่อนให้ดูช้า ๆ หนึ่งรอบแล้วหยุด ครั้งต่อไปภาพนิ่งตั้งแต่เปิด
 * (เจ้าของโปรเจกต์เป็นห่วงว่าขยับตลอดจะน่ารำคาญสำหรับคนที่เข้ามาบ่อย)
 *
 * ไม่มีปุ่มเปิดเสียง เพราะไฟล์ตัวอย่างยังเป็นเสียงทดสอบ (PLACEHOLDER_AUDIO)
 * คำบรรยายใช้คำถามจากคลังจริง ไม่แต่งคำพูดใส่ปากคนในภาพ
 */
export default function LandingHero({ photos }: { photos: HeroPhoto[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // go = ภาพที่กำลังไปหา (นับต่อไปเรื่อย ๆ ไม่วนกลับ) · pos = ตำแหน่งจริงขณะเลื่อน
  const s = useRef({ go: 0, pos: 0, from: 0, t: GLIDE, held: 0, left: photos.length, playing: true, drag: false, px: -999, near: 0 });
  const wake = useRef(() => {});
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const n = photos.length;

  const go = (to: number) => {
    Object.assign(s.current, { go: to, from: s.current.pos, t: 0, held: 0 });
    setAt(mod(to, n));
    wake.current();
  };

  useEffect(() => {
    const cv = canvas.current;
    const g = cv?.getContext("2d");
    if (!cv || !g || !n) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const st = s.current;
    let seenBefore = false;
    try {
      seenBefore = !!localStorage.getItem(SEEN);
    } catch {} // เบราว์เซอร์ปิดที่เก็บข้อมูล = ถือว่ามาครั้งแรก
    if (seenBefore || still) {
      st.playing = false;
      setPlaying(false);
    }
    let w = 0, h = 0, raf = 0, last = 0, clock = 0, intro = still || seenBefore ? 1 : 0, seen = true;

    const pics = photos.map((p) => {
      const i = new Image();
      i.onload = () => wake.current();
      i.src = `/img/${p.img}.webp`;
      return i;
    });

    // iOS 15 ลงไปยังไม่มี roundRect ได้แท่งเหลี่ยมแทน ดีกว่าจอว่าง
    const bar = (x: number, y: number, bw: number, bh: number, r: number) =>
      g.roundRect ? g.roundRect(x, y, bw, bh, r) : g.rect(x, y, bw, bh);

    const draw = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      // กว้างลงตัวกับจำนวนแท่ง แท่งหนึ่งจึงไม่คร่อมสองภาพ
      const tile = Math.round(Math.min(700, w * 0.8) / PITCH) * PITCH;
      const left = (w - tile) / 2 - st.pos * tile;
      const frac = st.pos - Math.floor(st.pos);
      const calm = 1 - 0.9 * 4 * frac * (1 - frac); // ระหว่างเลื่อน ภาพหุบเป็นคลื่น แล้วบานใหม่
      const grow = smooth(0, 0.45, intro), bloom = smooth(0.35, 1, intro);

      for (let k = Math.floor(-left / tile); k * tile + left < w; k++) {
        const pic = pics[mod(k, n)], ready = pic.complete && pic.naturalWidth > 0;
        const tx = left + k * tile;
        const bars: [number, number, number, number, number][] = [];
        for (let b = 0; b < tile / PITCH; b++) {
          const x = Math.round((tx + b * PITCH) * dpr) / dpr;
          const next = Math.round((tx + (b + 1) * PITCH) * dpr) / dpr;
          if (next < 0 || x > w) continue;
          const i = k * (tile / PITCH) + b, cx = x + PITCH / 2;
          const open = (1 - smooth(tile / 2 - 12, tile / 2 + 190, Math.abs(cx - w / 2))) * calm * bloom;
          const near = Math.exp(-(((cx - st.px) / 70) ** 2)) * st.near;
          const voice = 0.12 + 0.44 * Math.abs(Math.sin(i * 0.37) * Math.sin(i * 0.11 + 1)) + 0.16 * Math.abs(Math.sin(i * 12.9));
          const wave = Math.max(0.02, voice * (1 + 0.1 * Math.sin(clock * 1.1 + i * 0.7)) * grow);
          const full = 0.97 - 0.03 * Math.sin(i * 0.55 + clock * 0.4);
          const bh = h * (wave + (full - wave) * open) * (1 - near * 0.08);
          const gap = 6 * (1 - open) + 2 * near * open;
          bars.push([x, (h - bh) / 2, Math.max(1, next - x - gap), bh, open]);
        }
        if (ready) {
          g.save();
          g.beginPath();
          for (const [x, y, bw, bh, o] of bars) bar(x, y, bw, bh, 4 - o);
          g.clip();
          const z = Math.max(tile / pic.naturalWidth, h / pic.naturalHeight);
          const [fx, fy] = photos[mod(k, n)].pos;
          g.drawImage(pic, tx + (tile - pic.naturalWidth * z) * fx, (h - pic.naturalHeight * z) * fy, pic.naturalWidth * z, pic.naturalHeight * z);
          g.restore();
        }
        g.fillStyle = "#dba23c";
        for (const [x, y, bw, bh, o] of bars) {
          const a = ready ? (1 - o) * 0.92 : 1;
          if (a < 0.01) continue;
          g.globalAlpha = a;
          g.beginPath();
          bar(x, y, bw, bh, 4 - o);
          g.fill();
        }
        g.globalAlpha = 1;
      }
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(50, now - (last || now));
      last = now;
      if (!st.drag) {
        if (st.playing && (st.held += dt) > HOLD) {
          Object.assign(st, { go: st.go + 1, from: st.pos, t: 0, held: 0 });
          setAt(mod(st.go, n));
          try {
            localStorage.setItem(SEEN, "1");
          } catch {}
          if (--st.left <= 0) {
            st.playing = false; // ครบรอบแล้วพัก อยากดูต่อกดเล่นเองได้
            setPlaying(false);
          }
        }
        st.t += dt;
        st.pos = st.from + (st.go - st.from) * smooth(0, GLIDE, st.t);
      }
      st.near += ((st.px > -900 ? 1 : 0) - st.near) * (1 - Math.exp(-dt / 400));
      intro = Math.min(1, intro + dt / 3000);
      if (st.playing || st.near > 0.02) clock += dt / 1000;
      draw();
      // กดหยุดแล้วและทุกอย่างนิ่ง = เลิกวาด ไม่กินแบต
      if (seen && (st.playing || st.drag || st.pos !== st.go || st.near > 0.02 || intro < 1)) raf = requestAnimationFrame(frame);
    };

    wake.current = () => {
      if (still) {
        if (!st.drag) st.pos = st.go;
        draw();
      } else if (!raf && seen) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };

    const ro = new ResizeObserver(([e]) => {
      w = e.contentRect.width;
      h = e.contentRect.height;
      draw();
      wake.current();
    });
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      wake.current();
    });
    io.observe(cv);
    return () => {
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(raf);
      wake.current = () => {};
    };
  }, [photos, n]);

  // ลากคลื่นไปมา — นิ้วเลื่อนขึ้นลงยังเลื่อนหน้าเว็บได้ตามปกติ (touch-action: pan-y)
  const from = useRef({ x: 0, pos: 0 });
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = s.current, box = e.currentTarget.getBoundingClientRect();
    if (st.drag) st.pos = from.current.pos - (e.clientX - from.current.x) / Math.min(700, box.width * 0.8);
    if (e.pointerType === "mouse") st.px = st.drag ? -999 : e.clientX - box.left;
    wake.current();
  };
  const drop = (e: React.PointerEvent) => {
    const st = s.current;
    if (!st.drag) return;
    st.drag = false;
    const dx = from.current.x - e.clientX;
    go(Math.round(from.current.pos) + (Math.abs(dx) < 40 ? 0 : Math.max(Math.sign(dx), Math.round(Math.abs(st.pos - from.current.pos)) * Math.sign(dx)) || Math.sign(dx)));
  };

  const q = photos[at];
  const round = "grid h-12 w-12 shrink-0 place-items-center rounded-full border border-paper-400 bg-paper-50 text-earth-800 transition hover:border-gold-500";
  return (
    <section
      className="hero-glow relative isolate -mt-22 overflow-hidden pt-24"
    >
      <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
        <h1 className="font-serif text-[2.15rem] leading-[1.28] text-earth-900 sm:text-[3.9rem] sm:leading-[1.2]">
          <span className="block">เก็บเสียงของท่าน</span>
          <span className="block">
            <span className="inline-block">
              ไว้เป็น<span className="hero-word font-book">หนังสือ</span>
            </span>
            <span className="inline-block">ของครอบครัว</span>
          </span>
        </h1>
        <p className="mt-4 text-[17px] leading-relaxed text-earth-800 sm:text-xl">
          <span className="inline-block">อ่านคำถามให้ท่านฟัง แล้วกดอัด</span>{" "}
          <span className="inline-block">เราเรียบเรียงเป็นเล่มที่กดฟังเสียงท่านได้</span>
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/interview/new"
            className="btn-warm inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-8 text-lg font-medium whitespace-nowrap transition max-sm:flex-1 max-sm:px-3"
          >
            <Mic size={20} /> เริ่มเก็บเรื่อง
          </Link>
          <Link
            href={DEMO_BOOK}
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-paper-400 bg-paper-50 px-6 text-lg whitespace-nowrap text-earth-900 transition hover:border-gold-500 max-sm:flex-1 max-sm:px-3"
          >
            <BookOpen size={20} /> ดูตัวอย่าง
          </Link>
        </div>
      </div>

      <div role="group" aria-label="ภาพและคำถามตัวอย่าง" className="pb-10 sm:pb-14">
        <div className="relative mt-7">
        <canvas
          ref={canvas}
          role="img"
          aria-label={q?.alt}
          className="block h-[19rem] w-full cursor-grab touch-pan-y select-none active:cursor-grabbing sm:h-[clamp(20rem,calc(100svh-28rem),32rem)]"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            from.current = { x: e.clientX, pos: s.current.pos };
            s.current.drag = true;
          }}
          onPointerMove={move}
          onPointerUp={drop}
          onPointerCancel={drop}
          onPointerLeave={() => {
            s.current.px = -999;
            wake.current();
          }}
        />
        {/* หน้าตาจริงของสองอย่างที่แอปทำให้ — ภาพประกอบ จึงซ่อนจาก screen reader และไม่ขวางการลากคลื่น */}
        <div aria-hidden className="pointer-events-none absolute inset-0 mx-auto max-w-6xl">
          <div className="hero-card top-[10%] left-6 hidden w-72 -rotate-2 lg:block">
            <p className="flex items-center gap-2.5 text-earth-800">
              <span className="btn-warm grid h-8 w-8 place-items-center rounded-full">
                <Mic size={15} />
              </span>
              คำถามต่อจากที่ท่านเล่า
            </p>
            <p className="mt-2.5 font-serif text-xl leading-snug text-earth-900">ขนมกล้วยสูตรนั้นทำยังไงคะ</p>
          </div>
          <div className="hero-card -bottom-3 left-1/2 w-[17.5rem] max-lg:-ml-[8.75rem] lg:right-4 lg:bottom-[9%] lg:left-auto lg:w-[19rem] lg:rotate-2">
            <p className="font-book text-lg leading-relaxed text-earth-900">บ้านหลังแรกของยายอยู่ริมคลอง</p>
            <p className="mt-1.5 flex items-center gap-2 text-verified-600">
              <Check size={17} /> ตรงกับเสียงที่ท่านเล่า
            </p>
          </div>
        </div>
        </div>
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/granddaughter.webp" alt="หลานสาวนั่งซบคุณยาย" className="mx-auto h-80 rounded-3xl" />
        </noscript>

        {q && (
          <div className="mx-auto mt-8 flex max-w-3xl items-center justify-center gap-3 px-4 max-sm:flex-wrap sm:gap-5">
            <button type="button" aria-label="ภาพก่อนหน้า" className={`${round} max-sm:order-2`} onClick={() => go(s.current.go - 1)}>
              <ChevronLeft size={22} />
            </button>
            <Link
              key={at}
              href={`/interview/new?topic=${q.topicId}`}
              className="group min-h-[5.5rem] flex-1 text-center max-sm:order-1 max-sm:basis-full"
            >
              <span className="block text-earth-700">ลองถามท่านเรื่อง{q.topic}</span>
              <span className="fade-in mt-0.5 block font-serif text-[1.35rem] leading-snug text-earth-900 underline-offset-8 group-hover:underline sm:text-[1.7rem]">
                <Phrases>{`“${q.text.replace(" ๆ ", "\u00a0ๆ\u00a0")}”`}</Phrases>
              </span>
            </Link>
            <button
              type="button"
              aria-label={playing ? "หยุดเลื่อนภาพ" : "เลื่อนภาพต่อ"}
              className={`${round} max-sm:order-3`}
              onClick={() => {
                s.current.playing = !playing;
                s.current.held = HOLD - 600; // กดเล่นแล้วเลื่อนเลย ไม่ต้องรอ
                s.current.left = n;
                setPlaying(!playing);
                wake.current();
              }}
            >
              {playing ? <Pause size={19} /> : <Play size={19} />}
            </button>
            <button type="button" aria-label="ภาพถัดไป" className={`${round} max-sm:order-4`} onClick={() => go(s.current.go + 1)}>
              <ChevronRight size={22} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
