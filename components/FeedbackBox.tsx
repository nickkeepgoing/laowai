"use client";

/**
 * กล่อง "อยากให้ปรับปรุงอะไร" — เล็ก ไม่บังคับ ไม่ขวางทาง
 *
 * วางไว้สองที่: หลังยืนยันบท (ช่วงที่ผู้ใช้เพิ่งผ่านทั้งเส้นทางมาและจำได้ชัด)
 * และท้ายหน้าคลัง (สำหรับคนที่กลับมาใช้ซ้ำ)
 * ข้อความไปถึงทีมที่หน้า /admin/feedback
 */

import { useState } from "react";
import { ChevronDown, MessageCircleHeart, Star } from "lucide-react";
import clsx from "clsx";
import { Button, inputClass } from "./ui";

export default function FeedbackBox({
  page,
  sessionId,
  folded = false,
}: {
  page: "library" | "review";
  sessionId?: string;
  /** พับไว้ให้เหลือบรรทัดเดียว — ใช้ท้ายหน้าที่คนเปิดทุกวัน */
  folded?: boolean;
}) {
  const [rating, setRating] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [err, setErr] = useState<string | null>(null);

  async function send() {
    if (!rating && !text.trim()) {
      setErr("เลือกดาวหรือพิมพ์สักนิดก่อนส่งนะคะ");
      return;
    }
    setState("sending");
    setErr(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, text, page, sessionId }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "ส่งไม่สำเร็จ");
      setState("sent");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ส่งไม่สำเร็จ");
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <div className="card-soft rounded-3xl p-6 text-earth-800" role="status">
        ขอบคุณค่ะ ทีมงานได้รับแล้ว และอ่านทุกข้อความ
      </div>
    );
  }

  return (
    <details open={!folded} className="card-soft group rounded-3xl px-6 py-3">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-serif text-xl text-earth-900">
        <MessageCircleHeart size={20} className="text-gold-500" aria-hidden />
        อยากให้ปรับปรุงอะไร
        <ChevronDown size={18} className="ml-auto text-earth-500 transition group-open:rotate-180" aria-hidden />
      </summary>
      <p className="mt-1 text-sm text-earth-700">ไม่บังคับ · ไม่ต้องใส่ชื่อ</p>

      <div className="mt-4 flex gap-1" role="radiogroup" aria-label="ให้คะแนนความพอใจ 1 ถึง 5 ดาว">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} ดาว`}
            onClick={() => setRating(n)}
            className="grid h-12 w-12 place-items-center rounded-xl transition hover:bg-paper-200"
          >
            <Star
              size={26}
              className={clsx(
                rating && n <= rating ? "fill-gold-400 text-gold-500" : "text-earth-400"
              )}
            />
          </button>
        ))}
      </div>

      <textarea
        className={clsx(inputClass, "mt-3 min-h-24")}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setErr(null);
        }}
        maxLength={1000}
        placeholder="เช่น ปุ่มอัดเสียงหายาก หรืออยากได้คำถามเรื่องงานบุญ"
        aria-label="สิ่งที่อยากให้ปรับปรุง"
      />
      {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
      <Button className="mt-3 mb-3" variant="ghost" onClick={send} disabled={state === "sending"}>
        {state === "sending" ? "กำลังส่ง…" : "ส่งให้ทีมงาน"}
      </Button>
    </details>
  );
}
