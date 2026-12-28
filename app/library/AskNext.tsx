"use client";

/**
 * "อยากถามเรื่องไหนต่อ" — เลือกผู้เล่า แล้วกดหัวข้อ ไปหน้าสัมภาษณ์ของท่านคนนั้นทันที
 *
 * ของเดิมเป็นกล่องที่หน้าตาเหมือนช่องพิมพ์ แต่กดแล้วพาไปสร้างผู้เล่าใหม่
 * คนเลยไม่รู้ว่าเป็นช่องค้นหา ช่องพิมพ์ หรือปุ่มอัด และไม่รู้ว่าจะถามใคร
 * อันนี้บอกตรง ๆ: ถามใคร · เรื่องอะไร · กดแล้วไปไหน
 */

import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";
import TopicIcon from "@/components/TopicIcon";

type Elder = { id: string; name: string };
type Topic = { id: string; title: string };

export default function AskNext({ elders, topics }: { elders: Elder[]; topics: Topic[] }) {
  const [who, setWho] = useState(elders[0]?.id);
  /** ชิปทั้ง 11 อันกินไปหนึ่งจอมือถือ ดันรายชื่อผู้เล่ากับหนังสือลงไปลึก */
  const [all, setAll] = useState(false);
  if (!who) return null;

  return (
    <section className="app-card mt-6 p-5 sm:p-6" aria-labelledby="ask-next">
      <h2 id="ask-next" className="text-xl font-medium text-earth-900">
        หรือเปลี่ยนไปถามเรื่องอื่น
      </h2>
      <p className="mt-1 text-earth-700">กดหัวข้อ แล้วเราจะมีคำถามให้อ่านให้ท่านฟังทีละข้อ</p>

      {elders.length > 1 && (
        <div className="mt-4 flex flex-wrap items-center gap-2" role="radiogroup" aria-label="ถามใคร">
          <span className="text-sm text-earth-500">ถาม</span>
          {elders.map((e) => (
            <button
              key={e.id}
              type="button"
              role="radio"
              aria-checked={who === e.id}
              onClick={() => setWho(e.id)}
              className={clsx(
                "min-h-11 rounded-full border px-4 transition",
                who === e.id
                  ? "border-gold-400 bg-gold-200 font-medium text-earth-900"
                  : "border-paper-400 bg-paper-50 text-earth-800 hover:border-gold-400"
              )}
            >
              {e.name}
            </button>
          ))}
        </div>
      )}

      {/* ห่อบรรทัดแทนการเลื่อนข้าง — ปุ่มไม่หลุดขอบกรอบบนมือถืออีก */}
      <div className="mt-4 flex flex-wrap gap-2">
        {topics.map((t, i) => (
          <Link
            key={t.id}
            href={`/interview/${who}?topic=${t.id}`}
            className={clsx(
              "min-h-11 items-center gap-2 rounded-full border border-paper-300 bg-paper-100 px-4 whitespace-nowrap text-earth-800 transition hover:border-gold-400 hover:bg-gold-200/60",
              i < 5 || all ? "inline-flex" : "hidden md:inline-flex"
            )}
          >
            <TopicIcon id={t.id} />
            {t.title}
          </Link>
        ))}
        {!all && topics.length > 5 && (
          <button
            type="button"
            onClick={() => setAll(true)}
            className="min-h-11 px-3 font-medium text-gold-600 underline underline-offset-4 md:hidden"
          >
            อีก {topics.length - 5} หัวข้อ
          </button>
        )}
      </div>
    </section>
  );
}
