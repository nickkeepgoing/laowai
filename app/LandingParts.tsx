"use client";

/** ชิ้นที่กดเล่นได้ของหน้าแรก (นอกจากจอแรก) — ที่เหลือเป็น HTML ธรรมดา โหลดเร็วแม้เน็ตต่างจังหวัด */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Mic, MoveHorizontal, RefreshCw } from "lucide-react";
import clsx from "clsx";
import { BookMockup, InterviewMockup, PhoneFrame, ReviewMockup } from "@/components/AppMockups";
import TopicIcon from "@/components/TopicIcon";
import { STEPS } from "@/lib/journey";

/**
 * คำถามจริงจากแอป สุ่มดูได้เรื่อย ๆ
 * คนส่วนใหญ่ไม่ได้ขาดเครื่องอัดเสียง แต่ไม่รู้จะเริ่มถามอะไร ให้ลองตรงนี้เลยดีกว่าอธิบาย
 */
export function QuestionPicker({ items }: { items: { topicId: string; topic: string; text: string }[] }) {
  const [i, setI] = useState(0);
  const q = items[i];
  if (!q) return null;
  return (
    <div className="elev-3 rounded-3xl border border-paper-300 bg-paper-50 p-5 sm:p-6">
      <p className="flex items-center gap-2.5 text-earth-700">
        <TopicIcon id={q.topicId} size={28} className="text-gold-600" /> {q.topic}
      </p>
      {/* min-h กันการ์ดเด้งตอนคำถามยาวไม่เท่ากัน */}
      <p aria-live="polite" className="mt-1.5 flex min-h-[3.9rem] items-center font-serif text-[1.45rem] leading-snug text-earth-900">
        “{q.text}”
      </p>
      <div className="mt-4 flex gap-2">
        <Link
          href={`/interview/new?topic=${q.topicId}`}
          className="btn-warm inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 font-medium transition"
        >
          <Mic size={18} /> ถามข้อนี้
        </Link>
        <button
          type="button"
          onClick={() => setI((i + 1) % items.length)}
          className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-paper-400 px-4 text-earth-800 transition hover:border-gold-400"
        >
          <RefreshCw size={17} /> ข้ออื่น
        </button>
      </div>
    </div>
  );
}

const DETAIL = [
  { img: "wooden-house", alt: "คุณยายนั่งอยู่บนพื้นเรือนไม้", pos: "50% 30%", text: "บอกว่าท่านเป็นใคร แล้วอ่านคำขออนุญาตให้ท่านฟัง ท่านตกลงก่อนถึงจะเริ่มอัดได้" },
  { img: "grandpa-smile", alt: "คุณตายิ้มให้กล้อง", pos: "100% 30%", text: "คุณอ่านคำถามแล้วกดอัด ท่านเล่าข้อละ 1–3 นาที จบแล้วมีคำถามต่อจากเรื่องที่ท่านเพิ่งเล่า" },
  { img: "photo-album", alt: "มือของผู้สูงอายุถืออัลบั้มภาพเก่า", pos: "45% 50%", text: "ระบบเรียบเรียงเสียงเป็นบทให้ คุณอ่านทวน กดฟังเทียบ และแก้ได้ทุกบรรทัด" },
  { img: "granddaughter", alt: "หลานสาวนั่งซบคุณยาย", pos: "100% 30%", text: "เปิดอ่านบนมือถือ ส่งลิงก์ให้พี่น้อง หรือพิมพ์เป็นเล่มที่มี QR ให้สแกนฟังเสียงท่าน" },
] as const;

/** ภาพถ่ายคู่กับหน้าจอจริงของขั้นนั้น — ภาพเปิดออกเป็นซี่เหมือนแท่งเสียงในจอแรก */
function StepVisual({ i, className }: { i: number; className: string }) {
  const d = DETAIL[i];
  return (
    <div className={clsx("relative overflow-hidden rounded-3xl bg-gold-200", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={d.img}
        src={`/img/${d.img}.webp`}
        alt={d.alt}
        loading="lazy"
        className="blinds absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition: d.pos }}
      />
      <div aria-hidden className="absolute right-3 bottom-0 w-[18.5rem] [zoom:0.6] lg:right-6 lg:[zoom:0.86]">
        <PhoneFrame className="h-[25rem] bg-paper-100 pt-5">
          <div key={i} className="screen-in">
            {i === 0 ? <ConsentMockup /> : i === 1 ? <InterviewMockup /> : i === 2 ? <ReviewMockup /> : <BookMockup />}
          </div>
        </PhoneFrame>
      </div>
    </div>
  );
}

/** เส้นทางสี่ขั้น — จอใหญ่: เลื่อนอ่านทางซ้าย ภาพทางขวาค้างไว้แล้วเปลี่ยนตาม · จอเล็ก: ภาพอยู่กับขั้นของตัวเอง */
export function StepTour() {
  const [at, setAt] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const items = [...(list.current?.children ?? [])];
    // ขั้นที่ผ่านเส้นกลางจอ คือขั้นที่กำลังอ่าน
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setAt(items.indexOf(e.target))),
      { rootMargin: "-50% 0px -50% 0px" },
    );
    items.forEach((x) => io.observe(x));
    return () => io.disconnect();
  }, []);
  return (
    <div className="mt-8 grid gap-14 lg:mt-4 lg:grid-cols-[0.8fr_1.2fr]">
      <ol ref={list} className="space-y-12 lg:space-y-0">
        {DETAIL.map((d, i) => (
          <li key={d.img} className="relative lg:flex lg:min-h-[25rem] lg:flex-col lg:justify-center lg:pl-20">
            {/* เส้นเชื่อมขั้น เติมสีทองตามที่อ่านถึง */}
            {i < DETAIL.length - 1 && (
              <span aria-hidden className="absolute top-1/2 left-6 hidden h-full w-0.5 bg-paper-300 lg:block">
                <span className={clsx("block h-full w-full origin-top bg-gold-500 transition-transform duration-700", at > i ? "scale-y-100" : "scale-y-0")} />
              </span>
            )}
            <StepVisual i={i} className="mb-5 h-72 sm:h-96 lg:hidden" />
            <span
              className={clsx(
                "grid h-12 w-12 place-items-center rounded-full font-serif text-xl transition-colors duration-500 max-lg:float-left max-lg:mr-4 lg:absolute lg:top-1/2 lg:left-0 lg:-translate-y-1/2",
                at >= i ? "btn-warm" : "border border-paper-400 bg-paper-50 text-earth-700",
              )}
            >
              {i + 1}
            </span>
            <h3 className="font-serif text-[1.7rem] leading-tight text-earth-900 max-lg:pt-1.5 sm:text-[2.1rem]">{STEPS[i]}</h3>
            <p className="mt-3 max-w-md text-lg leading-relaxed text-earth-800 max-lg:clear-both">{d.text}</p>
          </li>
        ))}
      </ol>
      <div className="hidden lg:block">
        <StepVisual i={at} className="sticky top-[max(6rem,calc(50vh-16rem))] my-10 h-[32rem]" />
      </div>
    </div>
  );
}

const FILES = [
  ["เสียงบันทึก 031", "48:12"],
  ["เสียงบันทึก 030", "1:12:40"],
  ["เสียงบันทึก 029", "0:07"],
  ["เสียงบันทึก 028", "36:55"],
  ["เสียงบันทึก 027", "52:03"],
];

const START = 92; // ยังเห็นหนังสือนิดเดียว จนกว่าจะเลื่อนมาถึง

/** ลากเทียบ: ไฟล์เสียงที่อัดเก็บไว้เอง ↔ หนังสือที่กดฟังได้ — ใช้ range ของเบราว์เซอร์ คีย์บอร์ดเลื่อนได้ */
export function Compare() {
  const [x, setX] = useState(START);
  const [touched, setTouched] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // เลื่อนให้ดูเองหนึ่งครั้งตอนเห็น คนจะได้รู้ว่าลากได้
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setX((v) => (v === START ? 42 : v)), io.disconnect()), { threshold: 0.6 });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={box}
      className={clsx("compare elev-3 relative aspect-[4/3] overflow-hidden rounded-3xl border border-paper-300 bg-paper-50 sm:aspect-[1200/800]", !touched && "compare-auto")}
      style={{ "--cut": `${x}%` } as React.CSSProperties}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/img/book-sample.jpg"
        alt="หนังสือตัวอย่างเปิดอยู่สองหน้า มีปุ่มฟังเสียงข้างทุกย่อหน้า"
        width={1200}
        height={855}
        loading="lazy"
        className="h-full w-full scale-[1.09] object-cover"
      />
      <div aria-hidden className="compare-top absolute inset-0 bg-[#ece8e1] px-4 pt-4 sm:px-10 sm:pt-8">
        {FILES.map(([name, len]) => (
          <p key={name} className="flex items-center justify-between border-b border-[#d6d0c6] max-sm:last:hidden py-2.5 text-earth-700 sm:py-4 sm:text-lg">
            {name} <span className="tabular-nums">{len}</span>
          </p>
        ))}
      </div>
      <p aria-hidden className="absolute bottom-3 left-3 rounded-full bg-earth-900 px-3.5 py-1.5 text-sm text-white sm:bottom-5 sm:left-5 sm:text-base">
        อัดเก็บไว้เอง
      </p>
      <p aria-hidden className="btn-warm absolute right-3 bottom-3 rounded-full px-3.5 py-1.5 text-sm sm:bottom-5 sm:right-5 sm:text-base">
        เก็บกับเล่าไว้
      </p>
      <span aria-hidden className="compare-line absolute inset-y-0 w-1 -translate-x-1/2 bg-gold-500">
        <span className="btn-warm absolute top-1/2 left-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-paper-50">
          <MoveHorizontal size={22} />
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={x}
        aria-label="ลากเพื่อเทียบไฟล์เสียงกับหนังสือ"
        onChange={(e) => {
          setTouched(true);
          setX(Number(e.target.value));
        }}
        className="absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
      />
    </div>
  );
}

function ConsentMockup() {
  return (
    <div className="space-y-3 p-5 text-[13px] leading-relaxed">
      <p className="font-serif text-[17px] text-earth-900">ท่านคือใคร</p>
      <div className="flex gap-1.5">
        {["ยาย", "ตา", "ย่า", "ปู่", "แม่", "พ่อ"].map((k, i) => (
          <span
            key={k}
            className={clsx(
              "rounded-xl border px-2.5 py-1.5",
              i === 0 ? "border-gold-400 bg-gold-200 text-earth-900" : "border-paper-300 bg-paper-50 text-earth-700",
            )}
          >
            {k}
          </span>
        ))}
      </div>
      <p className="rounded-xl border border-paper-300 bg-paper-50 px-3 py-2.5 text-earth-900">ยายสมจิต</p>
      <p className="pt-1 font-serif text-[17px] text-earth-900">ขออนุญาตยายสมจิต</p>
      <p className="rounded-xl bg-gold-200 px-3 py-2.5 font-medium text-earth-900">
        “ยายสมจิตยินยอมให้หนูอัดไหมคะ”
      </p>
      <p className="flex items-center gap-2 text-earth-800">
        <span className="grid h-5 w-5 place-items-center rounded bg-verified-600 text-paper-50">
          <Check size={13} />
        </span>
        ยายสมจิตตอบตกลงแล้ว
      </p>
    </div>
  );
}
