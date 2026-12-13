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

type Elder = { id: string; name: string };
type Topic = { id: string; title: string; icon: string };

export default function AskNext({ elders, topics }: { elders: Elder[]; topics: Topic[] }) {
  const [who, setWho] = useState(elders[0]?.id);
  if (!who) return null;
  const name = elders.find((e) => e.id === who)?.name ?? "";

  return (
    <section className="app-card mt-6 p-5 sm:p-6" aria-labelledby="ask-next">
      <h2 id="ask-next" className="text-xl font-medium text-earth-900">
        อยากถามเรื่องไหนต่อ?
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
                  ? "border-ink-800 bg-ink-800 text-paper-50"
                  : "border-paper-400 bg-paper-50 text-earth-800 hover:border-gold-400"
              )}
            >
              {e.name}
            </button>
          ))}
        </div>
      )}

      {/* ห่อบรรทัดแทนการเลื่อนข้าง — ปุ่มไม่หลุดขอบกรอบบนมือถืออีก */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {topics.map((t) => (
          <Link
            key={t.id}
            href={`/interview/${who}?topic=${t.id}`}
            className="flex min-h-12 items-center gap-2 rounded-2xl border border-paper-300 bg-paper-50 px-3 text-earth-800 transition hover:border-gold-400 hover:bg-paper-100"
          >
            <span aria-hidden>{t.icon}</span>
            <span className="leading-tight">{t.title}</span>
          </Link>
        ))}
      </div>
      <p className="mt-3 text-sm text-earth-500">กำลังจะถาม: {name}</p>
    </section>
  );
}
