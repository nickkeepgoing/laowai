"use client";

/** ฟอร์มเพิกถอนลิงก์หนังสือ — ยืนยันก่อนกด เพราะ QR ที่พิมพ์ไปแล้วจะใช้ไม่ได้อีก */

import { useState } from "react";
import { Button, inputClass } from "@/components/ui";

export default function RevokeForm() {
  const [link, setLink] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function revoke() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ link }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "เพิกถอนไม่สำเร็จ");
      setMsg({ ok: true, text: "เพิกถอนแล้ว ลิงก์และ QR เดิมใช้ไม่ได้ ครอบครัวจะเห็นลิงก์ใหม่ในหน้าตรวจบทของตัวเอง" });
      setLink("");
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "เพิกถอนไม่สำเร็จ" });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <div>
      <label className="block">
        <span className="mb-2 block text-earth-800">วางลิงก์หนังสือที่ครอบครัวส่งมา</span>
        <input
          className={inputClass}
          value={link}
          onChange={(e) => {
            setLink(e.target.value);
            setConfirming(false);
          }}
          placeholder="https://laowai-th.vercel.app/book/…"
        />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {confirming ? (
          <>
            <Button variant="danger" onClick={revoke} disabled={busy}>
              {busy ? "กำลังเพิกถอน…" : "ยืนยัน เพิกถอนลิงก์นี้"}
            </Button>
            <Button variant="quiet" onClick={() => setConfirming(false)}>
              ยกเลิก
            </Button>
            <span className="text-sm text-earth-700">QR ที่พิมพ์ไปแล้วจะสแกนไม่ได้อีก</span>
          </>
        ) : (
          <Button variant="ghost" onClick={() => setConfirming(true)} disabled={!link.trim()}>
            เพิกถอนลิงก์
          </Button>
        )}
      </div>
      {msg && (
        <p role="status" className={msg.ok ? "mt-3 text-verified-600" : "mt-3 text-red-700"}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
