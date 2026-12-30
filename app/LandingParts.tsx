"use client";

/** ชิ้นที่กดเล่นได้ของหน้าแรก (นอกจากจอแรก) — ที่เหลือเป็น HTML ธรรมดา โหลดเร็วแม้เน็ตต่างจังหวัด */

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Mic, RefreshCw } from "lucide-react";
import TopicIcon from "@/components/TopicIcon";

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
        <span key={i} className="fade-in [animation-duration:0.6s]">
          “{q.text}”
        </span>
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

/** ตัวอย่างที่เราเขียนเอง ให้เห็นว่าคำถามถัดไปมาจากสิ่งที่ท่านเพิ่งเล่า (ในแอป AI คิดจากเรื่องจริงของท่าน) */
const TOLD = [
  ["ยายเคยหาบขนมไปขายที่ตลาด", ["ขนมอะไรขายดีที่สุดคะ", "ใครสอนยายทำขนมคะ", "วันที่ขายไม่หมด ยายทำยังไงคะ"]],
  ["ตานั่งรถไฟเข้ากรุงเทพตอนอายุสิบหก", ["คืนแรกตาไปนอนที่ไหนครับ", "ในกระเป๋าตามีอะไรบ้างครับ", "ตาคิดถึงบ้านตอนไหนที่สุดครับ"]],
  ["แม่ตัดเสื้อใส่เองทุกตัว", ["แม่หัดตัดเสื้อจากใครคะ", "เสื้อตัวไหนที่แม่รักที่สุดคะ", "ตอนนั้นซื้อผ้าจากที่ไหนคะ"]],
] as const;

export function NextQuestions() {
  const [at, setAt] = useState(0);
  return (
    <div className="grid overflow-hidden rounded-3xl border border-paper-300 bg-paper-50 lg:grid-cols-2">
      <div className="p-5 sm:p-9">
        <h3 className="text-lg text-earth-700">ท่านเล่าว่า</h3>
        <div className="mt-4 space-y-3">
          {TOLD.map(([told], i) => (
            <button
              key={told}
              type="button"
              aria-pressed={i === at}
              onClick={() => setAt(i)}
              className={`flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl border px-5 py-3 text-left font-book text-xl leading-snug transition ${i === at ? "border-gold-500 bg-gold-200 text-earth-900" : "border-paper-400 text-earth-800 hover:border-gold-400"}`}
            >
              {told}
              <ArrowRight size={20} className={`shrink-0 max-lg:rotate-90 ${i === at ? "text-gold-600" : "text-earth-500"}`} />
            </button>
          ))}
        </div>
      </div>
      <div className="border-paper-300 bg-gold-200/45 p-5 max-lg:border-t sm:p-9 lg:border-l" aria-live="polite">
        <h3 className="text-lg text-earth-700">คุณถามต่อได้ว่า</h3>
        <ul key={at} className="mt-4 space-y-3">
          {TOLD[at][1].map((q, i) => (
            <li key={q} className="fade-in flex min-h-16 items-center rounded-2xl bg-paper-50 px-5 py-3 font-serif text-xl leading-snug text-earth-900" style={{ animationDelay: `${i * 0.16}s`, animationFillMode: "backwards", animationDuration: "0.6s" }}>
              {q}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
