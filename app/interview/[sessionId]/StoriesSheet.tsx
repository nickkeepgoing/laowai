"use client";

/** เรื่องที่เล่าแล้วในหัวข้อนี้ — ฟัง ลบ และทำเป็นบท */

import { useState } from "react";
import Link from "next/link";
import { BookOpen, ClipboardCheck, Loader2, Trash2 } from "lucide-react";
import Sheet from "@/components/Sheet";
import AudioPlayer from "@/components/AudioPlayer";
import { Button, Notice } from "@/components/ui";
import { Phrases } from "@/components/layout";
import type { Clip } from "@/lib/types";

export default function StoriesSheet({
  open,
  onClose,
  title,
  clips,
  say,
  draftId,
  composing,
  err,
  onCompose,
  onForget,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  clips: Clip[];
  say: (q: string) => string;
  draftId?: string;
  composing: boolean;
  err: string | null;
  onCompose: () => void;
  onForget: (id: string) => Promise<void>;
}) {
  /** กดถังขยะแล้วต้องกดยืนยันอีกครั้งในแถวเดียวกัน เสียงท่านอัดใหม่ไม่ได้ */
  const [sure, setSure] = useState<string | null>(null);

  return (
    <Sheet open={open} onClose={onClose} title={`${title} · ${clips.length} เรื่อง`}>
      {/* เครื่องเล่นถอดคลื่นเสียงตอนโหลด จึงสร้างเฉพาะตอนเปิดแผ่นนี้ */}
      {open && (
        <ul className="space-y-5">
          {clips.map((c) => (
            <li key={c.id}>
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 text-lg leading-snug text-earth-900">
                  <Phrases>{say(c.question)}</Phrases>
                </p>
                {sure === c.id ? (
                  <Button variant="danger" size="sm" className="shrink-0" onClick={() => void onForget(c.id)}>
                    ลบถาวร
                  </Button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSure(c.id)}
                    aria-label={`ลบเรื่อง ${c.question}`}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-earth-500 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 size={19} />
                  </button>
                )}
              </div>
              <AudioPlayer src={c.audioUrl} clipId={c.id} label={c.question} compact />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-7 space-y-3">
        {err && <Notice tone="error">{err}</Notice>}
        {draftId && (
          <Link href={`/review/${draftId}`} className="btn-warm flex min-h-14 items-center justify-center gap-2 rounded-2xl px-6 text-lg font-medium">
            <ClipboardCheck size={20} /> ตรวจบทที่ทำไว้
          </Link>
        )}
        <Button size="lg" variant={draftId ? "ghost" : "primary"} className="w-full" disabled={composing || clips.length === 0} onClick={onCompose}>
          {composing ? <Loader2 size={20} className="animate-spin" /> : <BookOpen size={20} />}
          {composing ? "กำลังทำบท" : draftId ? "ทำใหม่ แทนบทเดิม" : "ทำเป็นหนังสือ"}
        </Button>
      </div>
    </Sheet>
  );
}
