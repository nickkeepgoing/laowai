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
        <TopicIcon id={q.topicId} size={36} /> {q.topic}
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
  { icon: "elder", who: "คุณ", text: "บอกว่าท่านเป็นใคร แล้วอ่านคำขออนุญาตให้ท่านฟัง ท่านตกลงก่อนถึงจะเริ่มอัดได้" },
  { icon: "mic", who: "ท่านกับคุณ", text: "คุณอ่านคำถามแล้วกดอัด ท่านแค่เล่า ข้อละ 1–3 นาที จบแล้วเรามีคำถามต่อจากเรื่องที่ท่านเพิ่งเล่าให้" },
  { icon: "check", who: "คุณ", text: "เราเรียบเรียงเสียงเป็นบทให้ คุณอ่านทวน กดฟังเทียบ และแก้ได้ทุกบรรทัด" },
  { icon: "book", who: "ทั้งบ้าน", text: "เปิดอ่านบนมือถือ ส่งลิงก์ให้พี่น้อง หรือพิมพ์เป็นเล่มที่มี QR ให้สแกนฟังเสียงท่าน" },
] as const;

/** เส้นทางสี่ขั้น — เส้นโค้งพาจากซ้ายไปขวา กดขั้นไหนเห็นหน้าจอจริงของขั้นนั้น */
export function StepTour() {
  const [at, setAt] = useState(1);
  const d = DETAIL[at];
  return (
    <div className="mt-8 sm:mt-10">
      <div className="relative">
        {/* จุดบนเส้น = กลางคอลัมน์ของแต่ละขั้น (12.5 / 37.5 / 62.5 / 87.5%) สลับต่ำ-สูง ตรงกับ lg:mt ข้างล่าง */}
        <svg aria-hidden viewBox="0 0 800 100" preserveAspectRatio="none" className="absolute inset-x-0 top-8 hidden h-20 w-full lg:block">
          <path
            d="M0 70 C 40 100, 60 100, 100 90 S 240 10, 300 10 S 440 90, 500 90 S 640 10, 700 10 S 770 20, 800 40"
            fill="none"
            stroke="var(--color-gold-400)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray="1 13"
            className="trail"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div aria-hidden className="absolute top-7 right-[12.5%] left-[12.5%] h-[3px] bg-gold-300 lg:hidden" />
        <ol className="relative grid grid-cols-4">
          {STEPS.map((s, i) => {
            const on = i === at;
            return (
              <li key={s} className={i % 2 ? "" : "lg:pt-16"}>
                <button type="button" aria-pressed={on} onClick={() => setAt(i)} className="group flex w-full flex-col items-center gap-2 pb-2">
                  <span
                    className={clsx(
                      "elev-2 grid h-14 w-14 place-items-center rounded-[1.25rem] transition duration-300 group-hover:-translate-y-1 sm:h-18 sm:w-18 sm:rounded-3xl",
                      on ? "btn-warm scale-110" : "bg-paper-50",
                    )}
                  >
                    <TopicIcon id={DETAIL[i].icon} size={44} className="max-sm:h-9 max-sm:w-9" />
                  </span>
                  <span className={clsx("text-center text-[0.92rem] sm:text-xl", on ? "font-serif text-earth-900" : "text-earth-700")}>
                    <span className="max-sm:hidden">{i + 1}. </span>
                    {s}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="honey-panel mt-5 grid items-center gap-6 overflow-hidden rounded-[2.25rem] px-5 pt-8 sm:mt-8 sm:px-10 lg:grid-cols-2 lg:gap-12 lg:px-14 lg:pt-12">
        {/* min-h กันกล่องยืดหดตอนเปลี่ยนขั้น */}
        <div aria-live="polite" className="min-h-[13rem] lg:pb-12">
          <p className="w-fit rounded-full bg-paper-50/80 px-4 py-1 text-earth-800">คนทำ: {d.who}</p>
          <h3 className="mt-3 font-serif text-3xl text-earth-900 sm:text-4xl">{STEPS[at]}</h3>
          <p className="mt-3 max-w-md text-lg leading-relaxed text-earth-900">{d.text}</p>
        </div>
        <div aria-hidden className="mx-auto h-[23rem] w-full max-w-[21rem] sm:h-[25rem]">
          <PhoneFrame className="h-[25rem] bg-paper-100 pt-6">
            {/* key ทำให้จอใหม่เลื่อนเข้ามาทุกครั้งที่เปลี่ยนขั้น */}
            <div key={at} className="screen-in sm:[zoom:1.12]">
              {at === 0 ? <ConsentMockup /> : at === 1 ? <InterviewMockup /> : at === 2 ? <ReviewMockup /> : <BookMockup />}
            </div>
          </PhoneFrame>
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
