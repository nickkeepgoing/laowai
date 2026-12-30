"use client";

/**
 * หน้าที่คนสแกน QR ในหนังสือจะเห็น — ส่วนใหญ่คือญาติที่อยากได้ยินเสียงท่านอีกครั้ง
 *
 * เรียงตามที่คนต้องการ: เห็นหน้าหรือรูปของเรื่องนั้น → กดฟัง → อ่านตาม → ฟังเรื่องต่อไป
 * ข้อความเป็นฉบับที่ครอบครัวตรวจแล้ว ไม่ใช่คำถอดเสียงดิบ และสว่างขึ้นตามที่ท่านพูด
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, Play } from "lucide-react";
import clsx from "clsx";
import AudioPlayer, { type AudioPlayerHandle } from "@/components/AudioPlayer";
import { Phrases } from "@/components/layout";
import { mmss, type Book } from "@/lib/book";

export default function ClipPlayer({ book, scanned, startMs, bookHref }: { book: Book; scanned?: string; startMs?: number; bookHref: string }) {
  const list = book.chapters.flatMap((c) =>
    c.stories
      .filter((s) => s.audioUrl && !s.again)
      .map((s) => {
        const lines = c.stories.filter((x) => x.clipId === s.clipId).flatMap((x) => x.lines);
        return { id: s.clipId!, url: s.audioUrl!, ms: s.durationMs, question: s.question, chapter: c.title, lines, photos: lines.flatMap((l) => l.photos) };
      }),
  );
  const [at, setAt] = useState(() => Math.max(0, scanned ? list.findIndex((s) => s.id.startsWith(scanned)) : 0));
  const [now, setNow] = useState(-1);
  const player = useRef<AudioPlayerHandle>(null);
  const top = useRef<HTMLDivElement>(null);
  /** เล่นทันทีหลังเปลี่ยนเรื่อง (คนกดเอง หรือเรื่องก่อนหน้าจบ) — ครั้งแรกที่เปิดหน้า เบราว์เซอร์ห้ามเล่นเองอยู่แล้ว */
  const auto = useRef(false);

  useEffect(() => {
    if (auto.current) player.current?.seek(0);
    auto.current = false;
  }, [at]);

  const pick = (i: number) => {
    auto.current = true;
    setNow(-1);
    setAt(i);
    top.current?.scrollIntoView({ behavior: "smooth" });
  };

  const s = list[at];
  if (!s) return null;
  const pics = s.photos.length ? s.photos : book.cover ? [book.cover] : [];

  return (
    <main ref={top} className="clip-page mx-auto max-w-xl pb-12 text-earth-900">
      {pics.length > 0 && (
        <div className="snap-row flex items-start overflow-x-auto sm:rounded-b-3xl">
          {pics.map((p) => (
            <figure key={p.id} className="w-full shrink-0 snap-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={p.caption || `รูปของ${book.elderName}`} style={{ aspectRatio: Math.max(0.95, p.w / p.h) }} className="w-full bg-paper-200 object-cover object-[50%_25%]" />
              {p.caption && <figcaption className="px-5 pt-2.5 text-earth-700">{p.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}

      <div className={clsx("px-5", pics.length ? "pt-5" : "pt-10")}>
        <p className="text-lg text-gold-600">
          {book.elderName} เล่าเรื่อง{s.chapter}
        </p>
        <h1 className="mt-1 mb-5 font-serif text-[1.7rem] leading-snug sm:text-[2rem]">
          <Phrases>{s.question}</Phrases>
        </h1>
        <AudioPlayer
          key={s.id}
          ref={player}
          src={s.url}
          clipId={s.id}
          label={s.question}
          startMs={s.id.startsWith(scanned ?? "-") ? startMs : undefined}
          large
          onTime={(ms) => setNow(s.lines.findIndex((l) => ms >= l.startMs - 150 && ms <= l.endMs + 400))}
          onEnded={() => (at + 1 < list.length ? pick(at + 1) : setNow(-1))}
        />

        <div className="mt-6 space-y-1">
          {s.lines.map((l, i) => (
            <button
              key={l.id}
              type="button"
              onClick={() => player.current?.seek(l.startMs)}
              className={clsx(
                "-mx-3 block w-[calc(100%+1.5rem)] rounded-xl px-3 py-2 text-left font-book text-[1.3rem] leading-[1.85] transition",
                i === now ? "bg-gold-200/70" : "hover:bg-paper-200/60",
              )}
            >
              {l.text}
            </button>
          ))}
        </div>

        <Link href={bookHref} className="mt-7 flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-gold-400 px-6 text-lg font-medium transition hover:bg-gold-200">
          <BookOpen size={20} /> เปิดอ่านทั้งเล่ม
        </Link>

        {list.length > 1 && (
          <section className="mt-9">
            <h2 className="mb-2 font-serif text-xl">เรื่องอื่นในเล่ม</h2>
            <ul className="divide-y divide-paper-300 border-y border-paper-300">
              {list.map((x, i) =>
                i === at ? null : (
                  <li key={`${x.chapter}${x.id}`}>
                    <button type="button" onClick={() => pick(i)} className="flex min-h-16 w-full items-center gap-3.5 py-3 text-left">
                      {x.photos[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={x.photos[0].url} alt="" className="h-13 w-13 shrink-0 rounded-xl object-cover" />
                      ) : (
                        <span className="grid h-13 w-13 shrink-0 place-items-center rounded-xl bg-gold-200/70 text-gold-600">
                          <Play size={20} fill="currentColor" className="ml-0.5" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1 text-lg leading-snug">
                        <Phrases>{x.question}</Phrases>
                      </span>
                      <span className="shrink-0 text-earth-700 tabular-nums">{mmss(x.ms)}</span>
                    </button>
                  </li>
                ),
              )}
            </ul>
          </section>
        )}

        <footer className="mt-9 text-center leading-relaxed text-earth-700">
          <p>{book.sample ? "เล่มตัวอย่าง ใช้เสียงทดสอบและภาพประกอบ" : `เสียงจริงของ${book.elderName} ไม่ได้สังเคราะห์ขึ้น`}</p>
          <p className="mt-1">
            เก็บเรื่องของคนที่คุณรักกับ{" "}
            <Link href="/" className="font-medium text-earth-900 underline underline-offset-4">
              เล่าไว้
            </Link>
          </p>
        </footer>
      </div>
    </main>
  );
}
