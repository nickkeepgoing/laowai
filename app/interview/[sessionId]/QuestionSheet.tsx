"use client";

/**
 * เลือกคำถาม — พิมพ์เอง ให้ AI ช่วยคิดจากสิ่งที่รู้เกี่ยวกับท่าน ต่อจากเรื่องที่เคยเล่า หรือชุดคำถามพื้นฐาน
 * และย้ายไปคุยเรื่องอื่น ซึ่งตั้งชื่อเองได้ ไม่จำกัดแค่หัวข้อที่เตรียมไว้
 */

import { useState } from "react";
import Link from "next/link";
import { Check, Loader2, Plus } from "lucide-react";
import clsx from "clsx";
import Sheet from "@/components/Sheet";
import TopicIcon from "@/components/TopicIcon";
import { Button, inputClass } from "@/components/ui";
import { Phrases } from "@/components/layout";
import { postJson } from "@/lib/api";
import type { Topic } from "@/lib/types";

export default function QuestionSheet({
  open,
  onClose,
  elder,
  topic,
  topics,
  current,
  answered,
  followUps,
  say,
  onAsk,
}: {
  open: boolean;
  onClose: () => void;
  elder: { id: string; name: string };
  topic: Topic;
  topics: { id: string; title: string }[];
  current: string;
  answered: Set<string>;
  followUps: string[];
  say: (q: string) => string;
  onAsk: (q: string) => void;
}) {
  const [text, setText] = useState("");
  const [ideas, setIdeas] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const typed = text.trim();

  async function think() {
    setBusy(true);
    setErr(null);
    try {
      const { questions } = await postJson<{ questions: string[] }>("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: elder.id, topic: topic.title, hint: typed }),
      });
      setIdeas(questions);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ลองอีกครั้ง");
    }
    setBusy(false);
  }

  const list = (title: string, qs: string[]) =>
    qs.length > 0 && (
      <section>
        <h3 className="mt-7 mb-1 font-serif text-xl text-earth-900">{title}</h3>
        <ul>
          {qs.map((q) => (
            <li key={q} className="not-first:border-t not-first:border-paper-300">
              <button
                type="button"
                onClick={() => onAsk(q)}
                aria-current={q === current ? "true" : undefined}
                className={clsx(
                  "flex min-h-13 w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left text-lg leading-snug transition hover:bg-gold-200/50",
                  answered.has(q) ? "text-earth-500" : "text-earth-900",
                  q === current && "font-semibold",
                )}
              >
                <span className="flex-1">
                  <Phrases>{say(q)}</Phrases>
                </span>
                {answered.has(q) && <Check size={20} aria-label="เล่าแล้ว" className="shrink-0 text-verified-600" />}
              </button>
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <Sheet open={open} onClose={onClose} title="เลือกคำถาม">
      <textarea
        className={`${inputClass} min-h-24 text-lg`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={200}
        aria-label="พิมพ์คำถาม หรือเรื่องที่อยากรู้เกี่ยวกับท่าน"
        placeholder={`พิมพ์คำถามเอง หรือเล่าว่า${elder.name}เคยทำอะไร เช่น เคยขายก๋วยเตี๋ยวหน้าโรงเรียน`}
      />
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Button variant="ghost" className="!px-3" onClick={think} disabled={busy}>
          {busy && <Loader2 size={18} className="animate-spin" />} {busy ? "กำลังคิด" : "ให้ AI ช่วยคิด"}
        </Button>
        {typed && (
          <Button className="!px-3" onClick={() => onAsk(typed)}>
            <Check size={18} /> ถามตามที่พิมพ์
          </Button>
        )}
      </div>
      {err && <p className="mt-3 text-red-700">{err}</p>}

      {list(`เหมาะกับ${elder.name}`, ideas)}
      {list("ต่อจากที่ท่านเล่า", followUps.filter((q) => !ideas.includes(q)))}
      {list(topic.title, topic.questions.map((q) => q.text))}

      <section>
        <h3 className="mt-7 mb-3 font-serif text-xl text-earth-900">คุยเรื่องอื่น</h3>
        <form action={`/interview/${elder.id}`} className="flex gap-2.5">
          <input name="title" required maxLength={60} className={inputClass} aria-label="ตั้งชื่อเรื่องเอง" placeholder="ตั้งชื่อเรื่องเอง เช่น ตอนบวช" />
          <Button variant="ghost" type="submit" className="shrink-0">
            <Plus size={18} /> เริ่ม
          </Button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {topics
            .filter((t) => t.id !== topic.id)
            .map((t) => (
              <Link
                key={t.id}
                href={`/interview/${elder.id}?topic=${t.id}`}
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-paper-400 px-4 text-earth-800 transition hover:border-gold-400"
              >
                <TopicIcon id={t.id} /> {t.title}
              </Link>
            ))}
        </div>
      </section>
    </Sheet>
  );
}
