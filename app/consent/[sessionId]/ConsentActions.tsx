"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Printer, Trash2 } from "lucide-react";
import { Button, Notice } from "@/components/ui";
import Sheet from "@/components/Sheet";
import { useToast } from "@/components/toast";
import { postJson } from "@/lib/api";
import { queueAll, queueRemove } from "@/lib/recorder";

/** พิมพ์ · ยกเลิกข้อที่ยอมเพิ่ม · ถอนทั้งหมด (= ลบทุกอย่างของท่าน) */
export default function ConsentActions({
  sessionId,
  elder,
  extras,
}: {
  sessionId: string;
  elder: string;
  extras: { key: string; label: string }[];
}) {
  const router = useRouter();
  const { success } = useToast();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function call(method: "PATCH" | "DELETE", body: object, done: () => void | Promise<void>) {
    setBusy(true);
    setErr(null);
    try {
      await postJson("/api/session", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, ...body }),
      });
      await done();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ทำไม่สำเร็จ ลองอีกครั้ง");
    }
    setBusy(false);
  }

  return (
    <div className="no-print mt-6 space-y-3">
      {extras.map((x) => (
        <div key={x.key} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-paper-300 bg-paper-50 p-4">
          <p className="min-w-0 flex-1 basis-60 text-earth-800">{x.label}</p>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              call("PATCH", { withdraw: x.key }, () => {
                success("ยกเลิกข้อนี้แล้ว");
                router.refresh();
              })
            }
          >
            ยกเลิกข้อนี้
          </Button>
        </div>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => window.print()}>
          <Printer size={18} /> พิมพ์หรือบันทึก PDF
        </Button>
        <Button variant="quiet" className="text-red-700" onClick={() => setAsk(true)}>
          <Trash2 size={16} /> ถอนความยินยอม
        </Button>
      </div>
      {err && !ask && <Notice tone="error">{err}</Notice>}

      <Sheet
        open={ask}
        onClose={() => setAsk(false)}
        title={`ลบเรื่องทั้งหมดของ${elder}?`}
        description="เสียง ข้อความ หนังสือ ลายเซ็น และรูปถ่ายจะหายถาวร กู้คืนไม่ได้"
        footer={
          <>
            <Button
              variant="danger"
              size="lg"
              disabled={busy}
              onClick={() =>
                call("DELETE", { confirm: "ถอนความยินยอม" }, async () => {
                  // เสียงที่ยังค้างส่งในเครื่องนี้ต้องหายด้วย ไม่งั้นพอเน็ตมาจะถูกส่งขึ้นไปอีก
                  for (const it of (await queueAll()) ?? []) if (it.sessionId === sessionId) await queueRemove(it.id);
                  success("ถอนความยินยอมและลบเรื่องทั้งหมดแล้ว");
                  router.replace("/library");
                  router.refresh();
                })
              }
            >
              <Trash2 size={18} /> {busy ? "กำลังลบ…" : "ลบถาวร"}
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setAsk(false)}>
              เก็บไว้ก่อน
            </Button>
          </>
        }
      >
        {err && <Notice tone="error">{err}</Notice>}
      </Sheet>
    </div>
  );
}
