"use client";

/** หน้าจัดเล่ม — ปกด้านซ้ายเปลี่ยนตามที่พิมพ์ทันที รูปปกบันทึกตอนเลือก ข้อความบันทึกตอนกดปุ่มทอง */

import { useState } from "react";
import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, ChevronRight, ImagePlus, LayoutTemplate, Loader2, Printer, X } from "lucide-react";
import BookCover from "@/components/BookCover";
import Wave from "@/components/Wave";
import { Page, Panel, Phrases } from "@/components/layout";
import { Button, inputClass, Label, Notice } from "@/components/ui";
import { useToast } from "@/components/toast";
import { postJson } from "@/lib/api";
import { PAGE_W } from "@/lib/design";
import type { Book, Quote } from "@/lib/book";
import { OwnPage } from "@/app/book/[token]/own";
import "@/app/book/book.css";
import { forPrint, sendPhoto, TOO_SMALL } from "@/lib/shrink";
import type { Photo } from "@/lib/types";
import RevokeLink from "./RevokeLink";

export default function CoverEditor({
  sessionId,
  bookToken,
  elderName,
  saved,
  autoTitle,
  cover: initialCover,
  arranged,
  quote,
  chapters,
}: {
  sessionId: string;
  bookToken: string;
  elderName: string;
  saved: { title: string; note: string; by: string };
  /** ชื่อที่ใช้ถ้าไม่ตั้งเอง */
  autoTitle: string;
  cover: Photo | null;
  /** จัดหน้าเองไว้แล้ว ตัวอย่างปกต้องเป็นหน้านั้น ไม่ใช่ปกมาตรฐาน */
  arranged: Book | null;
  quote: Quote | null;
  chapters: { id: string; title: string; photos: number; ready: boolean }[];
}) {
  const router = useRouter();
  const { success } = useToast();
  const [form, setForm] = useState(saved);
  const [cover, setCover] = useState(initialCover);
  const [busy, setBusy] = useState<"" | "photo" | "save">("");
  const [err, setErr] = useState<string | null>(null);
  const ready = chapters.some((c) => c.ready);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function run(kind: "photo" | "save", work: () => Promise<void>) {
    setBusy(kind);
    setErr(null);
    try {
      await work();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ทำไม่สำเร็จ ลองอีกครั้ง");
    }
    setBusy("");
  }

  const pick = (file: File) =>
    run("photo", async () => {
      const pic = await forPrint(file).catch(() => {
        throw new Error("เปิดรูปนี้ไม่ได้ ลองเลือกรูปอื่น");
      });
      setCover(await sendPhoto(pic, { sessionId }));
    });

  const removeCover = () =>
    run("photo", async () => {
      await postJson("/api/photo", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: cover!.id }) });
      setCover(null);
    });

  const save = () =>
    run("save", async () => {
      await postJson("/api/book", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId, ...form }) });
      if (ready) router.push(`/book/${bookToken}`);
      else success("บันทึกแล้ว");
    });

  return (
    <Page width="app">
      <Link href={`/library?who=${sessionId}#books`} className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-earth-700 hover:text-earth-900">
        <ArrowLeft size={18} /> หน้าหลัก
      </Link>
      <h1 className="font-serif text-[1.8rem] leading-snug text-earth-900 sm:text-[2.2rem]">
        <Phrases>{`จัดเล่มของ${elderName}`}</Phrases>
      </h1>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[22rem_1fr] lg:gap-6">
        <Panel title="หน้าปก" className="lg:sticky lg:top-24">
          <div className={clsx("mx-auto aspect-[148/210] overflow-hidden rounded-r-lg rounded-l-sm shadow-[0_24px_40px_-22px_rgba(87,70,52,0.75)]", arranged ? "w-[240px]" : "w-60 lg:w-full")}>
            {arranged ? (
              <OwnPage page={arranged.design!.pages[0]} no={0} book={{ ...arranged, title: form.title.trim() || autoTitle, cover }} pages={arranged.design!.pages} mode="screen" clipUrl="" k={240 / PAGE_W} />
            ) : (
              <BookCover name={elderName} title={form.title.trim() || autoTitle} photo={cover?.url} wave={quote && <Wave of={quote} n={84} style={{ height: "100%" }} />} />
            )}
          </div>
          <div className="mt-5 flex justify-center gap-2">
            <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border border-paper-400 bg-paper-50 px-5 font-medium text-earth-800 transition focus-within:ring-4 focus-within:ring-gold-200 hover:border-gold-400">
              {busy === "photo" ? <Loader2 size={19} className="animate-spin" /> : <ImagePlus size={19} />}
              {cover ? "เปลี่ยนรูป" : "ใส่รูปท่าน"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={busy !== ""}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void pick(f);
                }}
              />
            </label>
            {cover && (
              <Button variant="quiet" className="!px-4" onClick={removeCover} disabled={busy !== ""}>
                <X size={18} /> เอาออก
              </Button>
            )}
          </div>
          {cover && Math.max(cover.w, cover.h) < TOO_SMALL && <p className="mt-3 text-center text-earth-700">รูปนี้เล็ก ถ้าพิมพ์เป็นเล่มอาจไม่คม</p>}
        </Panel>

        <div className="grid gap-5 lg:gap-6">
          <Panel title="ข้อความในเล่ม">
            <div className="space-y-5">
              <label className="block">
                <Label>ชื่อเล่ม</Label>
                <input className={inputClass} value={form.title} onChange={set("title")} maxLength={60} placeholder={autoTitle} />
              </label>
              <label className="block">
                <Label>คำจากครอบครัว หน้าแรกของเล่ม</Label>
                <textarea
                  className={`${inputClass} field-sizing-content min-h-32 leading-relaxed`}
                  value={form.note}
                  onChange={set("note")}
                  maxLength={480}
                  placeholder="เช่น ทำไมถึงอยากเก็บเรื่องของท่านไว้ หรืออยากบอกอะไรกับคนที่เปิดอ่าน"
                />
              </label>
              <label className="block">
                <Label>ลงชื่อ</Label>
                <input className={inputClass} value={form.by} onChange={set("by")} maxLength={60} placeholder="เช่น นิค หลานยาย" />
              </label>
              {err && <Notice tone="error">{err}</Notice>}
              <Button size="lg" className="w-full" onClick={save} disabled={busy !== ""}>
                {busy === "save" ? <Loader2 size={20} className="animate-spin" /> : <BookOpen size={20} />}
                {ready ? "บันทึกแล้วเปิดดูเล่ม" : "บันทึก"}
              </Button>
            </div>
          </Panel>

          {chapters.length > 0 && (
            <Panel title="รูปในแต่ละบท">
              <ul className="-my-3 divide-y divide-paper-300">
                {chapters.map((c) => (
                  <li key={c.id}>
                    <Link href={`/review/${c.id}`} className="flex min-h-16 items-center gap-3 py-3 text-earth-900">
                      <span className="min-w-0 flex-1 text-lg leading-snug font-medium">
                        <Phrases>{c.title}</Phrases>
                      </span>
                      <span className={c.ready ? "text-earth-700" : "font-medium text-gold-600"}>{!c.ready ? "รอคุณตรวจ" : c.photos ? `${c.photos} รูป` : "ใส่รูป"}</span>
                      <ChevronRight size={18} className="shrink-0 text-earth-500" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {ready && (
            <Link href={`/cover/${sessionId}/edit`} className="app-card group flex min-h-20 items-center gap-4 px-5 py-4 text-earth-900 transition hover:border-gold-500 sm:px-7">
              <LayoutTemplate size={28} strokeWidth={1.6} className="shrink-0 text-gold-600" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-[1.3rem] leading-snug">จัดหน้าเอง</span>
                <span className="block text-earth-700">
                  <Phrases>ย้าย ย่อ หรือเอาออกได้ทุกชิ้น</Phrases>
                </span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-earth-500" aria-hidden />
            </Link>
          )}

          {ready && (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              <Link href={`/book/${bookToken}#print`} className="inline-flex min-h-12 items-center gap-2 px-3 font-medium text-earth-800 underline underline-offset-4">
                <Printer size={19} className="text-gold-600" /> พิมพ์หรือบันทึกเป็น PDF
              </Link>
              <RevokeLink sessionId={sessionId} elderName={elderName} />
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}
