"use client";

/** สองชิ้นของหน้าแรกที่กดเล่นได้ — ที่เหลือทั้งหน้าเป็น HTML ธรรมดา โหลดเร็วแม้เน็ตต่างจังหวัด */

import Link from "next/link";
import { useState } from "react";
import { Check, Mic, RefreshCw } from "lucide-react";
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
  { img: "wooden-house", alt: "คุณยายนั่งอยู่บนพื้นเรือนไม้", pos: "50% 35%", who: "คุณ", text: "บอกว่าท่านเป็นใคร แล้วอ่านคำขออนุญาตให้ท่านฟัง ท่านตกลงก่อนถึงจะเริ่มอัดได้" },
  { img: "grandpa-smile", alt: "คุณตายิ้มให้กล้อง", pos: "80% 30%", who: "ท่านกับคุณ", text: "คุณอ่านคำถามแล้วกดอัด ท่านเล่าข้อละ 1–3 นาที จบแล้วมีคำถามต่อจากเรื่องที่ท่านเพิ่งเล่า" },
  { img: "photo-album", alt: "มือของผู้สูงอายุถืออัลบั้มภาพเก่า", pos: "60% 50%", who: "คุณ", text: "ระบบเรียบเรียงเสียงเป็นบทให้ คุณอ่านทวน กดฟังเทียบ และแก้ได้ทุกบรรทัด" },
  { img: "granddaughter", alt: "หลานสาวนั่งซบคุณยาย", pos: "100% 30%", who: "ทั้งครอบครัว", text: "เปิดอ่านบนมือถือ ส่งลิงก์ให้พี่น้อง หรือพิมพ์เป็นเล่มที่มี QR ให้สแกนฟังเสียงท่าน" },
] as const;

/** เส้นทางสี่ขั้น — กดขั้นไหนเห็นภาพและหน้าจอจริงของขั้นนั้น */
export function StepTour() {
  const [at, setAt] = useState(1);
  const d = DETAIL[at];
  return (
    <div className="mt-8 sm:mt-10">
      <ol className="grid grid-cols-4 border-b border-paper-300">
        {STEPS.map((s, i) => {
          const on = i === at;
          return (
            <li key={s}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setAt(i)}
                className={clsx(
                  "-mb-px flex min-h-14 w-full items-center justify-center gap-2.5 border-b-2 px-1 pb-3 text-[0.95rem] transition max-sm:flex-col max-sm:gap-1.5 sm:text-lg lg:justify-start",
                  on ? "border-gold-500 font-medium text-earth-900" : "border-transparent text-earth-700 hover:text-earth-900",
                )}
              >
                <span
                  className={clsx(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-full text-base tabular-nums",
                    on ? "btn-warm" : "border border-paper-400",
                  )}
                >
                  {i + 1}
                </span>
                {s}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-5 grid overflow-hidden rounded-3xl bg-paper-200 sm:mt-6 lg:grid-cols-[1fr_1.35fr]">
        {/* min-h กันกล่องยืดหดตอนเปลี่ยนขั้น */}
        <div aria-live="polite" className="min-h-[13rem] self-center p-6 sm:p-10 lg:p-12">
          <p className="text-earth-700">ผู้ทำ: {d.who}</p>
          <h3 className="mt-1 font-serif text-[1.8rem] text-earth-900 sm:text-[2.2rem]">{STEPS[at]}</h3>
          <p className="mt-3 max-w-md text-lg leading-relaxed text-earth-800">{d.text}</p>
        </div>
        {/* จอเล็ก: ภาพอยู่บน เครื่องอยู่ล่าง · จอใหญ่: เครื่องซ้อนขวา ไม่บังหน้าคนในภาพ */}
        <div className="overflow-hidden lg:relative lg:h-[29rem]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={d.img}
            src={`/img/${d.img}.webp`}
            alt={d.alt}
            loading="lazy"
            className="screen-in h-60 w-full object-cover sm:h-96 lg:absolute lg:inset-0 lg:h-full lg:w-[72%]"
            style={{ objectPosition: d.pos }}
          />
          <div aria-hidden className="relative mx-auto -mt-10 w-[17.5rem] lg:absolute lg:right-8 lg:bottom-0 lg:w-[18.5rem]">
            <PhoneFrame className="h-[22rem] bg-paper-100 pt-5 lg:h-[25rem]">
              {/* key ทำให้จอใหม่เลื่อนเข้ามาทุกครั้งที่เปลี่ยนขั้น */}
              <div key={at} className="screen-in">
                {at === 0 ? <ConsentMockup /> : at === 1 ? <InterviewMockup /> : at === 2 ? <ReviewMockup /> : <BookMockup />}
              </div>
            </PhoneFrame>
          </div>
        </div>
      </div>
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
