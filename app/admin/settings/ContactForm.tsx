"use client";

import { useState } from "react";
import { Card } from "@/components/ui";

export default function ContactForm({ current }: { current: string }) {
  const [value, setValue] = useState(current);
  const [saved, setSaved] = useState(current);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (next: string) => {
    setBusy(true);
    setMsg(null);
    const r = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactUrl: next }),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: j.error ?? "บันทึกไม่สำเร็จ" });
    setValue(j.contactUrl);
    setSaved(j.contactUrl);
    setMsg({ ok: true, text: j.contactUrl ? "บันทึกแล้ว ปุ่ม “ติดต่อเรา” ขึ้นบนเว็บแล้ว" : "ลบแล้ว ปุ่ม “ติดต่อเรา” ถูกซ่อน" });
  };

  return (
    <Card className="max-w-2xl p-6">
      <h2 className="text-xl font-medium text-earth-900">ช่องทางติดต่อทีม</h2>
      <p className="mt-1 text-earth-700">
        ปุ่ม “ติดต่อเรา” ในหน้าแรก หน้าราคา และหน้า login จะพาไปที่นี่ ใส่ได้ทั้ง @LINE ID, อีเมล หรือเบอร์โทร
      </p>
      <form
        className="mt-4 flex flex-col gap-3 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void save(value);
        }}
      >
        <label className="sr-only" htmlFor="contact">ช่องทางติดต่อ</label>
        <input
          id="contact"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="@laowai หรือ team@example.com"
          className="min-h-12 flex-1 rounded-xl border border-paper-400 bg-paper-50 px-4 text-earth-900 focus:border-gold-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || value.trim() === saved}
          className="min-h-12 rounded-xl bg-ink-800 px-6 font-medium text-paper-50 transition hover:bg-ink-700 disabled:opacity-40"
        >
          {busy ? "กำลังบันทึก…" : "บันทึก"}
        </button>
      </form>
      {saved && (
        <div className="mt-5 text-sm text-earth-700">
          ปุ่มที่ครอบครัวเห็น (กดลองได้)
          <a
            href={saved}
            target="_blank"
            rel="noreferrer"
            className="my-2 flex min-h-12 w-fit items-center rounded-2xl border-2 border-gold-400 px-5 font-medium text-earth-900 transition hover:bg-gold-200"
          >
            ติดต่อเรา
          </a>
          <span className="break-all">ไปที่ {saved}</span> ·{" "}
          <button type="button" onClick={() => void save("")} className="text-red-700 underline underline-offset-2">
            ลบ
          </button>
        </div>
      )}
      {msg && (
        <p role="status" className={msg.ok ? "mt-3 text-verified-600" : "mt-3 text-red-700"}>
          {msg.text}
        </p>
      )}
    </Card>
  );
}
