"use client";

/**
 * "อยากถามเรื่องไหนต่อ" — เลือกผู้เล่า แล้วกดหัวข้อ ไปหน้าสัมภาษณ์ของท่านคนนั้นทันที
 *
 * ของเดิมเป็นกล่องที่หน้าตาเหมือนช่องพิมพ์ แต่กดแล้วพาไปสร้างผู้เล่าใหม่
 * คนเลยไม่รู้ว่าเป็นช่องค้นหา ช่องพิมพ์ หรือปุ่มอัด และไม่รู้ว่าจะถามใคร
 * อันนี้บอกตรง ๆ: ถามใคร · เรื่องอะไร · กดแล้วไปไหน
 */

import { useState } from "react";
import clsx from "clsx";
import TopicTile from "@/components/TopicTile";

/** มือถือโชว์เท่านี้ก่อน ครบ 11 เรื่องกินหลายจอ ดันผู้เล่ากับหนังสือลงไปลึก */
const SHOWN = 4;

type Elder = { id: string; name: string };
type Topic = { id: string; title: string };

export default function AskNext({ elders, topics }: { elders: Elder[]; topics: Topic[] }) {
  const [who, setWho] = useState(elders[0]?.id);
  const [all, setAll] = useState(false);
  if (!who) return null;

  return (
    <section className="mt-12" aria-labelledby="ask-next">
      <h2 id="ask-next" className="font-serif text-[1.7rem] text-earth-900">
        หรือถามเรื่องอื่น
      </h2>
      <p className="mt-1 text-lg text-earth-700">กดเรื่องที่อยากฟัง มีคำถามให้อ่านทีละข้อ</p>

      {elders.length > 1 && (
        <div className="mt-4 flex flex-wrap items-center gap-2" role="radiogroup" aria-label="ถามใคร">
          <span className="text-lg text-earth-700">ถาม</span>
          {elders.map((e) => (
            <button
              key={e.id}
              type="button"
              role="radio"
              aria-checked={who === e.id}
              onClick={() => setWho(e.id)}
              className={clsx(
                "min-h-12 rounded-full border px-5 text-lg transition",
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

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
        {topics.map((t, i) => (
          <TopicTile
            key={t.id}
            id={t.id}
            title={t.title}
            href={`/interview/${who}?topic=${t.id}`}
            className={i < SHOWN || all ? undefined : "max-md:hidden"}
          />
        ))}
      </div>
      {!all && topics.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mt-3 min-h-12 w-full rounded-2xl border border-paper-400 bg-paper-50 font-medium text-earth-900 md:hidden"
        >
          ดูอีก {topics.length - SHOWN} เรื่อง
        </button>
      )}
    </section>
  );
}
