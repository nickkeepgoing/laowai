"use client";

/** ชิ้นที่กดเล่นได้ของหน้าแรก (นอกจากจอแรก) — ที่เหลือเป็น HTML ธรรมดา โหลดเร็วแม้เน็ตต่างจังหวัด */

import Link from "next/link";
import { useState } from "react";
import { Mic, RefreshCw } from "lucide-react";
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
