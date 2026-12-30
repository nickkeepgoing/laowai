"use client";

/**
 * ตัวแก้ชุดคำถาม — กดแล้วบันทึกทันที ไม่มีปุ่ม "บันทึกทั้งหมด" ให้ลืมกด
 * ทุกการเปลี่ยนส่งไปที่ /api/admin/questions ซึ่งตรวจสิทธิ์อีกชั้น แล้วรีเฟรชหน้าจาก server
 */

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Plus } from "lucide-react";
import clsx from "clsx";
import { Button, inputClass } from "@/components/ui";
import type { BankQuestion } from "@/lib/types";
import { glue } from "@/lib/thai";
import TopicIcon from "@/components/TopicIcon";

async function post(body: object) {
  const res = await fetch("/api/admin/questions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "บันทึกไม่สำเร็จ");
}

export default function QuestionEditor({
  topics,
  questions,
}: {
  topics: { id: string; title: string }[];
  questions: BankQuestion[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState<Record<string, string>>({});

  async function run(body: object) {
    setBusy(true);
    setErr(null);
    try {
      await post(body);
      router.refresh();
      return true;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const save = (q: BankQuestion, patch: Partial<BankQuestion>) =>
    run({ action: "save", id: q.id, topic: q.topic, text: q.text, hidden: q.hidden, sensitive: q.sensitive, ...patch });

  return (
    <div className="space-y-3">
      {err && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
          {err}
        </p>
      )}
      {topics.map((t) => {
        const qs = questions.filter((q) => q.topic === t.id).sort((a, b) => a.order - b.order);
        return (
          <details key={t.id} className="group">
            {/* พับไว้ทีละหัวข้อ — กางหมด 71 ข้อยาว 22 จอมือถือ */}
            <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3 rounded-2xl border border-paper-300 bg-paper-100 px-4 group-open:mb-2">
              <TopicIcon id={t.id} />
              <span className="flex-1 font-serif text-xl text-earth-900">{glue(t.title)}</span>
              <span className="text-sm whitespace-nowrap text-earth-700">
                {qs.length} ข้อ{qs.some((q) => q.hidden) && ` · ซ่อน ${qs.filter((q) => q.hidden).length}`}
              </span>
              <ChevronDown size={18} className="text-earth-500 transition group-open:rotate-180" aria-hidden />
            </summary>
            <ol className="divide-y divide-paper-200 rounded-2xl border border-paper-300 bg-paper-50">
              {qs.map((q, i) => (
                <li key={q.id} className={clsx("flex flex-wrap items-start gap-3 px-4 py-3", q.hidden && "opacity-60")}>
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      aria-label="เลื่อนขึ้น"
                      disabled={busy || i === 0}
                      onClick={() => run({ action: "move", id: q.id, dir: -1 })}
                      className="grid h-11 w-11 place-items-center rounded-xl border border-paper-300 text-earth-700 hover:bg-paper-200 disabled:opacity-30"
                    >
                      <ArrowUp size={17} />
                    </button>
                    <button
                      type="button"
                      aria-label="เลื่อนลง"
                      disabled={busy || i === qs.length - 1}
                      onClick={() => run({ action: "move", id: q.id, dir: 1 })}
                      className="grid h-11 w-11 place-items-center rounded-xl border border-paper-300 text-earth-700 hover:bg-paper-200 disabled:opacity-30"
                    >
                      <ArrowDown size={17} />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    {editing === q.id ? (
                      <div className="flex flex-col gap-2">
                        <textarea
                          className={clsx(inputClass, "min-h-20")}
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          aria-label="แก้คำถาม"
                          maxLength={300}
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={busy || !draft.trim()}
                            onClick={async () => (await save(q, { text: draft.trim() })) && setEditing(null)}
                          >
                            บันทึก
                          </Button>
                          <Button size="sm" variant="quiet" onClick={() => setEditing(null)}>
                            ยกเลิก
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-lg leading-relaxed text-earth-900">
                        {q.text}
                        {q.hidden && <span className="ml-2 text-sm text-earth-500">(ซ่อนอยู่)</span>}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
                      {editing !== q.id && (
                        <button
                          type="button"
                          className="min-h-11 text-ink-700 underline underline-offset-4"
                          onClick={() => {
                            setEditing(q.id);
                            setDraft(q.text);
                          }}
                        >
                          แก้ข้อความ
                        </button>
                      )}
                      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-earth-800">
                        <input
                          type="checkbox"
                          className="h-5 w-5 accent-ink-800"
                          checked={q.hidden}
                          disabled={busy}
                          onChange={(e) => save(q, { hidden: e.target.checked })}
                        />
                        ซ่อนจากครอบครัว
                      </label>
                    </div>
                  </div>
                </li>
              ))}
              <li className="flex flex-wrap items-center gap-2 px-4 py-3">
                <input
                  className={clsx(inputClass, "min-w-0 flex-1")}
                  placeholder="พิมพ์คำถามใหม่ เช่น ตอนเด็ก ๆ ชอบกินขนมอะไรคะ"
                  aria-label={`เพิ่มคำถามในหัวข้อ ${t.title}`}
                  value={adding[t.id] ?? ""}
                  maxLength={300}
                  onChange={(e) => setAdding((a) => ({ ...a, [t.id]: e.target.value }))}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy || !(adding[t.id] ?? "").trim()}
                  onClick={async () => {
                    const ok = await run({
                      action: "save",
                      topic: t.id,
                      text: (adding[t.id] ?? "").trim(),
                      hidden: false,
                      sensitive: false,
                    });
                    if (ok) setAdding((a) => ({ ...a, [t.id]: "" }));
                  }}
                >
                  <Plus size={16} /> เพิ่มคำถาม
                </Button>
              </li>
            </ol>
          </details>
        );
      })}
    </div>
  );
}
