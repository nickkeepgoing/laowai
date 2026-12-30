"use client";

/** ใส่รูปใต้ย่อหน้า หรือแก้คำบรรยาย/เอารูปเดิมออก */

import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import Sheet from "@/components/Sheet";
import { Button, inputClass, Label, Notice } from "@/components/ui";
import { postJson } from "@/lib/api";
import { sendPhoto, TOO_SMALL, type Shrunk } from "@/lib/shrink";
import type { Photo } from "@/lib/types";

export type Editing = { photo: Photo } | { pic: Shrunk; url: string; clipId: string; claimId: string };

/** ผู้เรียกใส่ key ให้ต่างกันต่อรูป คำบรรยายของรูปก่อนจะได้ไม่ค้างมา */
export default function PhotoSheet({
  sessionId,
  editing,
  onClose,
  onDone,
}: {
  sessionId: string;
  editing: Editing;
  onClose: () => void;
  onDone: (change: { saved: Photo } | { removed: string }) => void;
}) {
  const old = "photo" in editing ? editing.photo : null;
  const [caption, setCaption] = useState(old?.caption ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { w, h } = "photo" in editing ? editing.photo : editing.pic;

  async function run(work: () => Promise<Parameters<typeof onDone>[0]>) {
    setBusy(true);
    setErr(null);
    try {
      onDone(await work());
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ทำไม่สำเร็จ ลองอีกครั้ง");
      setBusy(false);
    }
  }
  const call = (method: "PATCH" | "DELETE", body: object) =>
    postJson("/api/photo", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  const save = () =>
    run(async () => {
      if ("pic" in editing) return { saved: await sendPhoto(editing.pic, { sessionId, clipId: editing.clipId, claimId: editing.claimId, caption }) };
      await call("PATCH", { id: editing.photo.id, caption });
      return { saved: { ...editing.photo, caption: caption.trim() } };
    });

  return (
    <Sheet
      open
      onClose={onClose}
      title={old ? "รูปนี้" : "ใส่รูปใต้ย่อหน้านี้"}
      footer={
        <>
          <Button size="lg" onClick={save} disabled={busy}>
            {busy && <Loader2 size={19} className="animate-spin" />} {old ? "บันทึก" : "ใส่รูปนี้"}
          </Button>
          {old && (
            <Button
              variant="danger"
              size="lg"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await call("DELETE", { id: old.id });
                  return { removed: old.id };
                })
              }
            >
              <Trash2 size={18} /> เอารูปออก
            </Button>
          )}
        </>
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={old ? old.url : (editing as { url: string }).url} alt="รูปที่เลือก" className="mx-auto max-h-[38dvh] rounded-xl" />
      {Math.max(w, h) < TOO_SMALL && <p className="mt-3 text-earth-700">รูปนี้เล็ก ถ้าพิมพ์เป็นเล่มอาจไม่คม</p>}
      <label className="mt-5 block">
        <Label>ใครอยู่ในรูป ที่ไหน ปีไหน</Label>
        <input className={inputClass} value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={140} placeholder="เช่น ยายกับแม่ ที่ตลาดบางคล้า ปี 2512" />
      </label>
      {err && (
        <div className="mt-4">
          <Notice tone="error">{err}</Notice>
        </div>
      )}
    </Sheet>
  );
}
