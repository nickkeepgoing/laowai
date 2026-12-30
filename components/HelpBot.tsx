"use client";

/**
 * ผู้ช่วยตอบวิธีใช้ — ปุ่มอยู่บนแถบบนข้างรูปโปรไฟล์ ไม่ลอยมุมจอ
 * (เคยลอยแล้วทับปุ่มทองกับปุ่มยืนยันบนมือถือ) หน้าแรกบนมือถือมีปุ่มเดียวกันในแถบล่างด้วย
 *
 * ใช้ popover ของเบราว์เซอร์: กดนอกกล่องหรือ Esc แล้วปิดเอง ไม่ต้องเขียนเพิ่ม
 */

import { glue } from "@/lib/thai";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, MessageCircleQuestion, SendHorizontal, X } from "lucide-react";
import clsx from "clsx";
import { hidesHelp } from "@/lib/chrome";
import { HELP } from "@/lib/help";
import { postJson } from "@/lib/api";
import { inputClass } from "./ui";

type Reply = { answer: string; link?: { href: string; label: string } };
type Turn = { q: string } & Partial<Reply>;

/** คำถามที่คนหน้านั้นน่าจะถาม */
const FOR: [RegExp, string[]][] = [
  [/^\/interview/, ["consent", "record", "retake", "privacy"]],
  [/^\/review/, ["fix", "book", "share", "delete"]],
  [/^\/library/, ["ask", "topic", "book", "share"]],
  [/^\/(account|consent)/, ["delete", "privacy", "consent", "share"]],
  [/./, ["start", "privacy", "price", "mic"]],
];

export function HelpButton({ className }: { className?: string }) {
  if (hidesHelp(usePathname())) return null;
  return (
    <button type="button" popoverTarget="help" aria-label="ถามวิธีใช้" className={clsx("inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full text-earth-800 transition hover:bg-paper-200 lg:px-4", className)}>
      <MessageCircleQuestion size={23} strokeWidth={1.9} />
      <span className="max-lg:hidden">ถามวิธีใช้</span>
    </button>
  );
}

export default function HelpBot() {
  const pathname = usePathname();
  const box = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  // ต้องมีปีกกา: Chrome รุ่นใหม่คืน Promise จาก scrollIntoView แล้ว React จะพัง
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [turns]);

  if (hidesHelp(pathname)) return null;
  const ids = FOR.find(([re]) => re.test(pathname))![1];

  async function ask(q: string) {
    if (!q || busy) return;
    setBusy(true);
    setText("");
    setTurns((t) => [...t, { q }]);
    const r = await postJson<Reply>("/api/help", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q }),
    }).catch((e): Reply => ({ answer: e instanceof Error ? e.message : "ตอบไม่ได้ในตอนนี้ ลองอีกครั้ง" }));
    setTurns((t) => [...t.slice(0, -1), { q, ...r }]);
    setBusy(false);
  }

  return (
    <div className="no-print">
      <div
        ref={box}
        id="help"
        popover="auto"
        role="dialog"
        aria-label="ถามวิธีใช้"
        className="fixed inset-auto right-3 m-0 max-md:bottom-[calc(0.75rem+env(safe-area-inset-bottom))] md:top-20 h-[min(34rem,72dvh)] w-[min(23rem,calc(100vw-1.5rem))] overflow-hidden rounded-3xl border border-paper-400 bg-paper-50 p-0 text-earth-800 shadow-[0_30px_80px_-24px_rgba(60,45,28,0.5)] md:right-6"
      >
        <div className="flex h-full flex-col">
          <header className="flex items-center border-b border-paper-300 py-1.5 pr-1.5 pl-5">
            <h2 className="flex-1 font-serif text-xl text-earth-900">ถามวิธีใช้</h2>
            <button type="button" popoverTarget="help" popoverTargetAction="hide" aria-label="ปิด" className="grid h-11 w-11 place-items-center rounded-full text-earth-500 hover:bg-paper-200">
              <X size={21} />
            </button>
          </header>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4" aria-live="polite">
            {turns.map((t, i) => (
              <div key={i} className="space-y-2">
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-gold-200 px-4 py-2 text-earth-900">{t.q}</p>
                {t.answer ? (
                  <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-paper-200 px-4 py-2.5">
                    <p className="leading-relaxed whitespace-pre-line">{glue(t.answer)}</p>
                    {t.link && (
                      <Link href={t.link.href} onClick={() => box.current?.hidePopover()} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-gold-600">
                        {t.link.label} <ArrowRight size={17} />
                      </Link>
                    )}
                  </div>
                ) : (
                  <p className="w-fit animate-pulse rounded-2xl rounded-bl-md bg-paper-200 px-4 py-2.5">กำลังตอบ</p>
                )}
              </div>
            ))}
            <div className={clsx("flex flex-wrap gap-2", turns.length > 0 && "border-t border-paper-300 pt-4")}>
              {HELP.filter((h) => ids.includes(h.id) && !turns.some((t) => t.q === h.q)).map((h) => (
                <button key={h.id} type="button" onClick={() => void ask(h.q)} className="min-h-11 rounded-full border border-paper-400 px-4 text-left transition hover:border-gold-400 hover:bg-gold-200/50">
                  {h.q}
                </button>
              ))}
            </div>
            <div ref={end} />
          </div>

          <form
            className="flex gap-2 border-t border-paper-300 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(text.trim());
            }}
          >
            <input className={`${inputClass} !min-h-12`} value={text} onChange={(e) => setText(e.target.value)} maxLength={300} aria-label="พิมพ์คำถาม" placeholder="พิมพ์คำถาม" />
            <button type="submit" disabled={busy || !text.trim()} aria-label="ส่งคำถาม" className="btn-warm grid h-12 w-12 shrink-0 place-items-center rounded-2xl disabled:opacity-40">
              <SendHorizontal size={20} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
