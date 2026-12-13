"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** ปุ่มอ่านแล้ว/ยังไม่อ่าน — เปลี่ยนทันทีแล้วรีเฟรชตัวเลขบนหน้า · ไม่ส่ง id = อ่านแล้วทั้งหมด */
export default function MarkRead({ id, read }: { id?: string; read: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/admin/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(id ? { id, read: !read } : { all: true }),
        });
        router.refresh();
        setBusy(false);
      }}
      className="min-h-11 whitespace-nowrap rounded-xl border border-paper-400 px-3 text-earth-800 transition hover:border-gold-400 disabled:opacity-50"
    >
      {!id ? "อ่านแล้วทั้งหมด" : read ? "ทำเป็นยังไม่อ่าน" : "อ่านแล้ว"}
    </button>
  );
}
