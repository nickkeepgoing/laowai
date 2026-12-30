"use client";

/**
 * เอกสารยินยอม — อ่านให้จบ ติ๊กยืนยัน แล้วเซ็นหรือถ่ายรูป
 *
 * ทำไมไม่ใช้เสียงเป็นหลักฐานแล้ว: เสียงปลอมได้ง่าย และไม่รู้ว่าท่านยินยอมกับข้อความไหน
 * ตอนนี้เก็บทั้งข้อความฉบับเต็ม ฉบับที่เท่าไร เวลา และลายเซ็นหรือรูปของท่าน
 *
 * ปุ่มล่างเป็นปุ่มเดียวที่บอกเสมอว่าต้องทำอะไรต่อ (อ่านต่อ → ติ๊ก → เซ็น → เริ่ม)
 * กดแล้วพาไปตรงนั้นเลย จึงไม่ต้องมีคำอธิบายว่าขาดอะไร
 */

import { useEffect, useRef, useState } from "react";
import { ArrowDown, Camera, Check, X } from "lucide-react";
import clsx from "clsx";
import { Button, Notice } from "./ui";
import ConsentText from "./ConsentText";
import SignaturePad from "./SignaturePad";
import { CONSENT_TITLE, CONSENT_VERSION, consentDocument, EXTRA_CONSENTS } from "@/lib/consent";

export type SignedConsent = {
  signature: Blob | null;
  photo: Blob | null;
  extra: Record<(typeof EXTRA_CONSENTS)[number]["key"], boolean>;
};

/** ย่อรูปจากกล้อง (มัก 4–12 MB) ให้เหลือไม่กี่ร้อย KB ก่อนส่ง · ได้ JPEG เสมอ แม้ต้นทางเป็น HEIC */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1400 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("แปลงรูปไม่ได้"))), "image/jpeg", 0.82));
}

export default function ConsentDialog({
  open,
  elder,
  recorder,
  busy,
  error,
  onClose,
  onSigned,
}: {
  open: boolean;
  elder: string;
  recorder: string;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSigned: (c: SignedConsent) => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const doc = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const agreeRef = useRef<HTMLLabelElement>(null);
  const signRef = useRef<HTMLDivElement>(null);

  const [read, setRead] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [signature, setSignature] = useState<Blob | null>(null);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const [extra, setExtra] = useState({ researchConsent: false, audioTrainingConsent: false });

  useEffect(() => {
    const el = box.current!;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  // ถึงบรรทัดสุดท้ายของเอกสารจริง ๆ ถึงจะนับว่าอ่านแล้ว
  useEffect(() => {
    if (!open) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setRead(true), { root: doc.current });
    io.observe(end.current!);
    return () => io.disconnect();
  }, [open]);

  const signed = Boolean(signature || photo);
  const next = !read ? "read" : !agreed ? "agree" : !signed ? "sign" : "go";
  const show = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: "smooth", block: "center" });

  return (
    <dialog
      ref={box}
      onClose={onClose}
      aria-label={CONSENT_TITLE}
      className="no-print m-0 mt-auto h-[94dvh] max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-earth-900/55 sm:m-auto sm:h-[min(92dvh,56rem)] sm:max-w-2xl"
    >
      <div className="flex h-full flex-col overflow-hidden rounded-t-3xl bg-paper-50 text-earth-800 sm:rounded-3xl">
        <header className="flex items-center gap-3 border-b border-paper-300 py-3 pr-2 pl-5 sm:pl-8">
          <h2 className="min-w-0 flex-1 font-serif text-xl leading-snug text-earth-900">{CONSENT_TITLE}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดเอกสาร"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-earth-500 hover:bg-paper-200 hover:text-earth-900"
          >
            <X size={22} />
          </button>
        </header>

        {/* tabIndex: คนใช้คีย์บอร์ดต้องเลื่อนอ่านได้ */}
        <div ref={doc} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-3 pb-8 text-[1.05rem] outline-none sm:px-8">
          <p className="text-sm text-earth-500">
            ฉบับ {CONSENT_VERSION} · {new Date().toLocaleDateString("th-TH", { dateStyle: "long" })}
          </p>
          <ConsentText text={consentDocument(elder, recorder)} />
          <div className="mt-3 space-y-2">
            {EXTRA_CONSENTS.map((x) => (
              <Tick key={x.key} on={extra[x.key]} set={(v) => setExtra((p) => ({ ...p, [x.key]: v }))}>
                {x.label}
              </Tick>
            ))}
          </div>
          <div ref={end} className="h-px" />

          <div className={clsx("mt-9 border-t-2 border-earth-900 pt-6 transition-opacity", !read && "pointer-events-none opacity-30")} inert={!read}>
            <Tick labelRef={agreeRef} on={agreed} set={setAgreed} strong>
              {elder}อ่านหรือฟังเอกสารนี้ครบแล้ว และยินยอมให้บันทึกเรื่องเล่า
            </Tick>

            <div ref={signRef} className="mt-5">
              <SignaturePad label={`ลายเซ็นของ${elder}`} onChange={setSignature} />
              {photo ? (
                <div className="mt-3 flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt="รูปที่แนบเป็นหลักฐาน" className="h-24 w-24 rounded-2xl object-cover" />
                  <Button variant="quiet" onClick={() => setPhoto(null)}>
                    <X size={16} /> เอารูปออก
                  </Button>
                </div>
              ) : (
                <label className="mt-3 flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-paper-400 text-lg text-earth-800 focus-within:ring-2 focus-within:ring-gold-400 hover:border-gold-400">
                  <Camera size={20} /> ถ่ายรูปท่าน หรือใบที่เซ็นแล้ว
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setPhotoErr(null);
                      try {
                        const blob = await shrink(f);
                        setPhoto({ blob, url: URL.createObjectURL(blob) });
                      } catch {
                        setPhotoErr("เปิดรูปนี้ไม่ได้ ลองถ่ายใหม่หรือเลือกรูปอื่น");
                      }
                    }}
                  />
                </label>
              )}
              {photoErr && <p className="mt-2 text-red-700">{photoErr}</p>}
            </div>
          </div>
        </div>

        <footer className="border-t border-paper-300 px-5 pt-3 sm:px-8" style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
          {error && (
            <div className="mb-3">
              <Notice tone="error">{error}</Notice>
            </div>
          )}
          <Button
            size="lg"
            variant={next === "go" ? "primary" : "ghost"}
            className="w-full"
            disabled={busy}
            onClick={() => {
              const el = doc.current!;
              if (next === "read") el.scrollBy({ top: el.clientHeight * 0.85, behavior: "smooth" });
              else if (next === "agree") show(agreeRef.current);
              else if (next === "sign") show(signRef.current);
              else onSigned({ signature, photo: photo?.blob ?? null, extra });
            }}
          >
            {busy ? (
              "กำลังบันทึก…"
            ) : next === "read" ? (
              <>
                อ่านต่อ <ArrowDown size={20} />
              </>
            ) : next === "agree" ? (
              "ติ๊กยืนยันว่าอ่านครบแล้ว"
            ) : next === "sign" ? (
              "เซ็นชื่อ หรือถ่ายรูป"
            ) : (
              <>
                <Check size={20} /> ยินยอม เริ่มเล่าเรื่อง
              </>
            )}
          </Button>
        </footer>
      </div>
    </dialog>
  );
}

function Tick({
  on,
  set,
  strong,
  labelRef,
  children,
}: {
  on: boolean;
  set: (v: boolean) => void;
  strong?: boolean;
  labelRef?: React.Ref<HTMLLabelElement>;
  children: React.ReactNode;
}) {
  return (
    <label
      ref={labelRef}
      className={clsx(
        "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition",
        on ? "border-gold-500 bg-gold-200/50" : "border-paper-400 hover:border-gold-400",
        strong && "text-lg font-semibold text-earth-900",
      )}
    >
      <input type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-gold-600" checked={on} onChange={(e) => set(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}
