"use client";

/** ปุ่มยกเลิกลิงก์ของหนังสือที่แชร์ไปแล้ว — ยืนยันก่อน เพราะ QR ที่พิมพ์ไปแล้วจะสแกนไม่ได้อีก */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link2Off } from "lucide-react";
import Sheet from "@/components/Sheet";
import { Button, Notice } from "@/components/ui";
import { useToast } from "@/components/toast";
import { postJson } from "@/lib/api";

export default function RevokeLink({
  chapterId,
  title,
}: {
  chapterId: string;
  title: string;
}) {
  const router = useRouter();
  const { success } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function revoke() {
    setBusy(true);
    setErr(null);
    try {
      await postJson("/api/chapter/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chapterId }),
      });
      setOpen(false);
      success("ยกเลิกลิงก์เดิมแล้ว เปิดหนังสือแล้วกดแชร์เพื่อส่งลิงก์ใหม่");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ยกเลิกไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        variant="quiet"
        size="sm"
        className="mt-2"
        onClick={() => setOpen(true)}
      >
        <Link2Off size={16} /> ยกเลิกลิงก์ที่แชร์ไป
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="ยกเลิกลิงก์เดิม?"
        description={`คนที่มีลิงก์ของ "${title}" อยู่จะเปิดไม่ได้อีก`}
        footer={
          <>
            <Button variant="danger" size="lg" onClick={revoke} disabled={busy}>
              {busy ? "กำลังยกเลิก…" : "ยกเลิกลิงก์"}
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setOpen(false)}>
              เก็บไว้เหมือนเดิม
            </Button>
          </>
        }
      >
        <p className="text-earth-700">
          QR ในเล่มที่พิมพ์ไปแล้วจะสแกนไม่ได้อีก หนังสือและเสียงยังอยู่ครบ
          และคุณจะได้ลิงก์ใหม่ไว้ส่งให้คนที่ต้องการ
        </p>
        {err && (
          <div className="mt-4">
            <Notice tone="error">{err}</Notice>
          </div>
        )}
      </Sheet>
    </>
  );
}
