"use client";

/**
 * คิวตรวจคู่คำถิ่น — กดรับ/ปัดตกแล้วมีผลทันที พร้อมปุ่ม "ย้อนกลับ"
 *
 * ไม่มีกล่องยืนยันก่อนกด เพราะงานนี้ต้องทำทีละหลายสิบคู่
 * ถ้าต้องกดยืนยันทุกครั้ง คนตรวจจะเหนื่อยแล้วเลิกตรวจ ปุ่มย้อนกลับปลอดภัยพอ เพราะไม่มีอะไรถูกลบ
 */

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { Button, inputClass } from "@/components/ui";
import type { CorrectionStatus } from "@/lib/types";

type Item = { id: string; asrText: string; humanText: string; regionLabel: string; date: string; audio: boolean };

export default function ReviewQueue({ items, reviewing }: { items: Item[]; reviewing: boolean }) {
  const router = useRouter();
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [last, setLast] = useState<{ item: Item; status: CorrectionStatus } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // ครอบครัวพิมพ์ผิดนิดเดียว ทีมแก้ให้ถูกแล้วรับ ดีกว่าปัดตกทิ้งทั้งคู่
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);

  async function setStatus(id: string, status: CorrectionStatus, humanText?: string) {
    const res = await fetch("/api/admin/corrections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, humanText }),
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "บันทึกไม่สำเร็จ");
  }

  async function decide(item: Item, status: CorrectionStatus, humanText?: string) {
    setErr(null);
    setEditing(null);
    setHidden((h) => new Set(h).add(item.id));
    try {
      await setStatus(item.id, status, humanText);
      setLast({ item: humanText ? { ...item, humanText } : item, status });
    } catch (e) {
      setHidden((h) => {
        const n = new Set(h);
        n.delete(item.id);
        return n;
      });
      setErr(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    }
  }

  async function undo() {
    if (!last) return;
    try {
      await setStatus(last.item.id, "pending");
      setHidden((h) => {
        const n = new Set(h);
        n.delete(last.item.id);
        return n;
      });
      setLast(null);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ย้อนกลับไม่สำเร็จ");
    }
  }

  const visible = items.filter((i) => !hidden.has(i.id));

  return (
    <div>
      {err && (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-red-700">
          {err}
        </p>
      )}
      {last && (
        <div role="status" className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl bg-earth-900 px-4 py-3 text-paper-100">
          <Check size={18} className="text-verified-400" aria-hidden />
          {last.status === "accepted" ? "รับ" : "ปัดตก"} &quot;{last.item.humanText}&quot; แล้ว
          <button type="button" onClick={undo} className="ml-auto min-h-11 px-2 text-gold-300 underline underline-offset-4">
            ย้อนกลับ
          </button>
        </div>
      )}
      {visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-paper-400 px-5 py-10 text-center text-earth-700">
          {reviewing ? "ตรวจครบแล้ว ไม่มีคู่คำถิ่นค้างในตัวกรองนี้" : "ไม่มีคู่คำถิ่นในตัวกรองนี้"}
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map((it, n) => (
            <li key={it.id} className="rounded-2xl border border-paper-300 bg-paper-50 p-4">
              <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
                <div>
                  <p className="text-sm text-earth-500">AI ถอดว่า</p>
                  <p className="text-lg text-earth-700">{it.asrText}</p>
                </div>
                <div className="border-l-4 border-gold-400 pl-3">
                  <p className="text-sm text-earth-500">ครอบครัวแก้เป็น</p>
                  {editing?.id === it.id ? (
                    <input
                      autoFocus
                      className={`${inputClass} mt-1`}
                      aria-label="แก้คำก่อนรับ"
                      maxLength={200}
                      value={editing.text}
                      onChange={(e) => setEditing({ id: it.id, text: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && editing.text.trim()) decide(it, "accepted", editing.text.trim());
                        if (e.key === "Escape") setEditing(null);
                      }}
                    />
                  ) : (
                    <p className="font-serif text-xl text-earth-900">{it.humanText}</p>
                  )}
                </div>
                {reviewing &&
                  (editing?.id === it.id ? (
                    <div className="grid grid-cols-2 gap-2 sm:flex">
                      <Button variant="quiet" onClick={() => setEditing(null)}>
                        ยกเลิก
                      </Button>
                      <Button
                        disabled={!editing.text.trim()}
                        onClick={() => decide(it, "accepted", editing.text.trim())}
                      >
                        <Check size={17} aria-hidden /> รับคำที่แก้
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:flex">
                      <Button variant="ghost" onClick={() => decide(it, "rejected")}>
                        <X size={17} aria-hidden /> ปัดตก
                      </Button>
                      <Button variant="ghost" onClick={() => setEditing({ id: it.id, text: it.humanText })}>
                        <Pencil size={16} aria-hidden /> แก้คำ
                      </Button>
                      <Button onClick={() => decide(it, "accepted")}>
                        <Check size={17} aria-hidden /> รับ
                      </Button>
                    </div>
                  ))}
              </div>
              <p className="mt-2 text-sm text-earth-500">
                <span className="rounded-full bg-paper-200 px-2.5 py-0.5 text-earth-700">{it.regionLabel}</span>{" "}
                · {it.date}
                {it.audio && " · ผูกกับเสียงได้ (ครอบครัวยินยอม)"}
                {reviewing && ` · ข้อ ${n + 1} จาก ${visible.length}`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
