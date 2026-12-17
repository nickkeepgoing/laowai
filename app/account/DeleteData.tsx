"use client";

/**
 * ลบข้อมูลครอบครัวทั้งหมด — คำสัญญาในหน้าความเป็นส่วนตัวต้องมีปุ่มจริง
 * เสียงของท่านอัดใหม่ไม่ได้ จึงต้องติ๊กรับรู้ก่อน ปุ่มลบถึงจะกดได้
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Trash2 } from "lucide-react";
import Sheet from "@/components/Sheet";
import { Button, Notice } from "@/components/ui";
import { useToast } from "@/components/toast";
import { postJson } from "@/lib/api";
import { queueAll, queueRemove } from "@/lib/recorder";

export default function DeleteData() {
  const router = useRouter();
  const { success } = useToast();
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function close() {
    setOpen(false);
    setSure(false);
    setErr(null);
  }

  async function remove() {
    setBusy(true);
    setErr(null);
    try {
      const { sessionIds } = await postJson<{ sessionIds: string[] }>(
        "/api/account",
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirm: "ลบทั้งหมด" }),
        },
      );
      // คลิปที่ยังไม่ได้ส่งอยู่ในเครื่องนี้ ต้องหายไปด้วย ไม่งั้นเสียงยังค้างอยู่
      for (const it of (await queueAll()) ?? []) {
        if (sessionIds.includes(it.sessionId)) await queueRemove(it.id);
      }
      close();
      success(sessionIds.length ? "ลบข้อมูลทั้งหมดแล้ว" : "ไม่มีข้อมูลให้ลบแล้ว");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ลบไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-15 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-paper-100"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-50 text-red-700">
          <Trash2 size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-earth-900">
            ลบข้อมูลครอบครัวทั้งหมด
          </span>
          <span className="block text-sm text-earth-500">
            ผู้เล่า เสียง และหนังสือทุกเล่ม
          </span>
        </span>
        <ChevronRight size={18} className="text-earth-400" />
      </button>

      <Sheet
        open={open}
        onClose={close}
        title="ลบข้อมูลทั้งหมดถาวร?"
        description="เสียงของท่านอัดใหม่ไม่ได้ ถ้าลบแล้วจะไม่มีใครกู้คืนให้ได้"
        footer={
          <>
            <Button
              variant="danger"
              size="lg"
              onClick={remove}
              disabled={!sure || busy}
            >
              <Trash2 size={18} /> {busy ? "กำลังลบ…" : "ลบถาวร"}
            </Button>
            <Button variant="ghost" size="lg" onClick={close}>
              เก็บไว้
            </Button>
          </>
        }
      >
        <ul className="space-y-2 text-earth-700">
          {[
            "ผู้เล่าทุกคนในคลัง และเสียงยินยอมของท่าน",
            "เสียงทุกคลิปและข้อความที่ถอดได้",
            "หนังสือทุกเล่ม ลิงก์และ QR ใช้ไม่ได้ทันที",
          ].map((x) => (
            <li key={x} className="flex items-start gap-2.5">
              <Trash2 size={16} className="mt-1 shrink-0 text-red-600" />
              {x}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-earth-500">
          ที่ยังอยู่: บัญชีของคุณ ตัวเลขการใช้งานที่ไม่มีชื่อและเนื้อหา
          และคำถิ่นที่คุณเคยช่วยแก้โดยไม่ได้ผูกกับเสียง
        </p>
        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-earth-900">
          <input
            type="checkbox"
            checked={sure}
            onChange={(e) => setSure(e.target.checked)}
            className="h-5 w-5 shrink-0"
          />
          ฉันเข้าใจว่ากู้คืนไม่ได้
        </label>
        {err && (
          <div className="mt-4">
            <Notice tone="error">{err}</Notice>
          </div>
        )}
      </Sheet>
    </>
  );
}
