"use client";

/**
 * หน้าที่คนสแกน QR ในหนังสือจะเห็น — ส่วนใหญ่คือญาติ ๆ ที่อยากได้ยินเสียงท่านอีกครั้ง
 *
 * ปรับตามผลทดสอบ: ของเดิมเหมือนรายการไฟล์เสียง ไม่ชวนให้นึกถึงคน
 *   - ส่วนหัวเป็นรูปท่านใหญ่ ๆ + ชื่อ + "ด้วยรักและคิดถึง"
 *   - หัวเรื่องแต่ละคลิปมาจากเนื้อหาที่ท่านเล่า คำถามเป็นตัวเล็กข้างใต้
 *   - ปุ่มฟังทั้งหมดต่อเนื่อง และมีข้อความให้กางอ่านตาม
 */

import { Phrases } from "@/components/layout";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronDown, Play } from "lucide-react";
import AudioPlayer, { type AudioPlayerHandle } from "@/components/AudioPlayer";
import type { Clip } from "@/lib/types";

/**
 * หัวเรื่องจากเนื้อหา: ใช้ย่อความของ claim แรกที่ตรวจแล้ว ไม่มีก็ใช้ประโยคแรกของคำถอดเสียง
 * ponytail: ไม่ได้เรียก AI ตั้งชื่อ ถ้าอยากได้ชื่อสวยกว่านี้ให้สร้างตอน analyze แล้วเก็บลง clip
 */
function titleOf(clip: Clip): string {
  const s = clip.claims.find((c) => c.verified)?.summary || clip.transcript.split(/[\n。.!?]| {2,}/)[0] || clip.question;
  return s.length > 60 ? `${s.slice(0, 58)}…` : s;
}

export default function ClipPlayer({
  clips,
  elderName,
  relation,
  chapterTitle,
  bookHref,
  startMs,
  sample = false,
}: {
  clips: Clip[];
  elderName: string;
  relation: string;
  chapterTitle: string;
  bookHref: string;
  startMs?: number;
  /** หนังสือตัวอย่างที่ยังใช้ไฟล์เสียงทดสอบ — ห้ามบอกว่าเป็นเสียงจริง */
  sample?: boolean;
}) {
  const players = useRef<(AudioPlayerHandle | null)[]>([]);
  const cards = useRef<(HTMLElement | null)[]>([]);
  // คลิปเดียว (สแกนจากข้างย่อหน้า) กางไว้ให้อ่านตาม · หลายคลิปพับไว้ ไม่งั้นต้องเลื่อน 4 จอกว่าจะเห็นเรื่องถัดไป
  const [opened, setOpened] = useState<Set<string>>(() => new Set(clips.length === 1 ? [clips[0].id] : []));
  const [chain, setChain] = useState(false);

  // มาจาก QR ข้างย่อหน้า → เลื่อนไปวินาทีนั้นให้เลย ไม่ต้องให้ผู้ใช้หา
  useEffect(() => {
    if (startMs != null && Number.isFinite(startMs)) {
      const id = setTimeout(() => players.current[0]?.seek(startMs), 400);
      return () => clearTimeout(id);
    }
  }, [startMs]);

  const play = (i: number) => {
    players.current[i]?.seek(0);
    cards.current[i]?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const toggle = (id: string) =>
    setOpened((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <main className="mx-auto max-w-md px-5 pt-24 pb-12">
      <header className="text-center">
        {/* ยังไม่มีระบบอัปโหลดรูป จึงใช้อักษรแรกของชื่อในวงทองแทนรูปท่าน */}
        <span className="mx-auto grid h-36 w-36 place-items-center rounded-full border-4 border-paper-50 bg-gradient-to-br from-gold-200 to-gold-400 font-serif text-6xl text-earth-900 shadow-[0_24px_48px_-24px_rgba(201,149,58,0.9)]">
          {elderName.slice(0, 1)}
        </span>
        <h1 className="mt-5 text-[2.6rem] text-earth-900" style={{ fontWeight: 700 }}>{elderName}</h1>
        {relation && <p className="mt-1 text-lg text-earth-700">{relation}</p>}
        <p className="mt-3 text-lg text-earth-700">ด้วยรักและคิดถึง</p>
        <div className="mx-auto my-6 h-px w-12 bg-paper-300" />
        <h2 className="font-serif text-2xl text-earth-900">{chapterTitle}</h2>
        <p className="mt-2 leading-relaxed text-earth-700">{sample ? "บทตัวอย่าง ใช้ไฟล์เสียงทดสอบ" : "นี่คือเสียงจริงของท่าน ไม่ได้สังเคราะห์ขึ้น"}</p>

        {clips.length > 1 && (
          <button
            type="button"
            onClick={() => {
              setChain(true);
              play(0);
            }}
            className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-2xl btn-warm px-6 font-medium transition"
          >
            <Play size={18} /> ฟังทั้งหมดต่อเนื่อง ({clips.length} เรื่อง)
          </button>
        )}
      </header>

      <div className="mt-9 space-y-4">
        {clips.map((clip, i) => {
          const open = opened.has(clip.id);
          return (
            <section
              key={clip.id}
              ref={(el) => {
                cards.current[i] = el;
              }}
              className="rounded-3xl border border-paper-300 bg-paper-50 p-5"
            >
              <h3 className="font-serif text-2xl leading-snug text-earth-900">{titleOf(clip)}</h3>
              <p className="mt-1 mb-4 text-earth-700"><Phrases>{`ถามว่า: ${clip.question}`}</Phrases></p>

              <AudioPlayer
                ref={(h) => {
                  players.current[i] = h;
                }}
                src={clip.audioUrl}
                clipId={clip.id}
                label={clip.question}
                startMs={i === 0 ? startMs : undefined}
                onEnded={() => {
                  if (chain && i + 1 < clips.length) play(i + 1);
                  else setChain(false);
                }}
              />

              <button
                type="button"
                onClick={() => toggle(clip.id)}
                aria-expanded={open}
                className="mt-3 inline-flex min-h-11 items-center gap-1 font-medium text-gold-600 hover:text-earth-900"
              >
                <ChevronDown size={18} className={`transition ${open ? "rotate-180" : ""}`} />
                {open ? "ซ่อนข้อความ" : "อ่านตามไปด้วย"}
              </button>

              {open && <p className="mt-1 leading-[1.9] text-earth-700">{clip.transcript}</p>}
            </section>
          );
        })}
      </div>

      <div className="mt-10 text-center">
        <Link
          href={bookHref}
          className="inline-flex min-h-12 items-center gap-2 rounded-2xl border-2 border-gold-400 px-6 font-medium text-earth-900 transition hover:bg-gold-200"
        >
          <BookOpen size={18} /> อ่านทั้งเล่ม
        </Link>
      </div>

      <footer className="mt-10 border-t border-paper-300 pt-6 text-center text-sm leading-relaxed text-earth-500">
        <p>
          <Phrases>ครอบครัวเป็นเจ้าของเสียงนี้ และเพิกถอนลิงก์นี้ได้ทุกเมื่อ</Phrases>
        </p>
        <p className="mt-2">
          เก็บเสียงและเรื่องเล่าของคนที่คุณรักด้วย{" "}
          <Link href="/" className="font-medium text-earth-800 underline underline-offset-4">
            เล่าไว้
          </Link>
        </p>
      </footer>
    </main>
  );
}
