"use client";

/**
 * หน้าตรวจ — มนุษย์เป็นคนตัดสินใจ AI ไม่มีสิทธิ์พิมพ์อะไรเอง
 *
 * หน้านี้คือหน้าหนังสือ ไม่ใช่ตาราง: อ่านไปเรื่อย ๆ แตะย่อหน้าไหน ปุ่มฟังกับแก้ขึ้นใต้ย่อหน้านั้น
 * (ย่อหน้าแรกเปิดไว้ให้ จึงเห็นเองว่าแตะได้ ไม่ต้องมีคำอธิบาย)
 *
 * 1. ขีดเส้นหยัก — คำที่ไม่มีอยู่ในเสียงต้นฉบับ
 * 2. ฟังเสียงท่าน → เล่นที่วินาทีที่ประโยคนั้นมา
 * 3. แก้คำที่ถอดผิด → เข้า dataset ภาษาถิ่น
 * 4. ใส่รูป → อยู่ใต้ย่อหน้านั้นทั้งบนจอ ในเล่มพิมพ์ และในหน้าที่สแกน QR
 * 5. ลบเรื่อง → ลบคลิป claim ย่อหน้า และ correction พร้อมกัน
 */

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Check, ChevronDown, ImagePlus, Loader2, Pause, Pencil, Send, Trash2, Volume2, X } from "lucide-react";
import clsx from "clsx";
import AudioPlayer from "@/components/AudioPlayer";
import Highlight from "@/components/Highlight";
import { Button, Notice, inputClass } from "@/components/ui";
import Sheet from "@/components/Sheet";
import FeedbackBox from "@/components/FeedbackBox";
import { Page, Phrases } from "@/components/layout";
import { useToast } from "@/components/toast";
import { postJson } from "@/lib/api";
import { indexClaims, paragraphAudioAnchor } from "@/lib/verify";
import { chapterQuote, photoHome, quoteChoices } from "@/lib/book";
import { glue } from "@/lib/thai";
import { forPrint } from "@/lib/shrink";
import type { Chapter, Clip, Paragraph, Photo, Region } from "@/lib/types";
import PhotoSheet, { type Editing } from "./PhotoSheet";

/** ดึงข้อความในเครื่องหมายคำพูดออกจาก flag เพื่อเอาไปไฮไลต์ในย่อหน้า */
function flaggedFragments(flags: string[]): string[] {
  return flags
    .map((f) => f.match(/["“”'](.+?)["“”']/)?.[1]?.trim())
    .filter((s): s is string => Boolean(s && s.length > 3));
}

/** ตัดข้อความออกเป็นชิ้น แล้วบอกว่าชิ้นไหนต้องไฮไลต์ */
function splitByFragments(text: string, frags: string[]) {
  let parts: { text: string; warn: boolean }[] = [{ text, warn: false }];
  for (const frag of frags) {
    parts = parts.flatMap((p) => {
      if (p.warn) return [p];
      const i = p.text.indexOf(frag);
      if (i < 0) return [p];
      return [
        { text: p.text.slice(0, i), warn: false },
        { text: frag, warn: true },
        { text: p.text.slice(i + frag.length), warn: false },
      ].filter((x) => x.text.length > 0);
    });
  }
  return parts;
}

export default function ReviewClient({
  chapter: initialChapter,
  clips: initialClips,
  elderName,
  region,
  bookToken,
  photos: initialPhotos,
}: {
  chapter: Chapter;
  clips: Clip[];
  elderName: string;
  region?: Region;
  /** ลิงก์ของทั้งเล่ม */
  bookToken: string;
  /** รูปในเรื่อง ไม่รวมรูปปก */
  photos: Photo[];
}) {
  const { success } = useToast();
  const [chapter, setChapter] = useState(initialChapter);
  const [clips, setClips] = useState(initialClips);
  /** ย่อหน้าที่แตะอยู่ — เริ่มที่จุดที่ต้องตรวจก่อน ไม่มีก็ย่อหน้าแรก */
  const [at, setAt] = useState<string | undefined>((initialChapter.paragraphs.find((p) => p.flags.length) ?? initialChapter.paragraphs[0])?.id);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [playing, setPlaying] = useState<string | null>(null);
  const [showClips, setShowClips] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Clip | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [photos, setPhotos] = useState(initialPhotos);
  const [photo, setPhoto] = useState<Editing | null>(null);
  const [quoting, setQuoting] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  /** วินาทีที่ต้องหยุดเอง — ฟังแค่ประโยคนั้น ไม่ต้องฟังทั้งคลิป */
  const stopAt = useRef(Infinity);

  const byId = useMemo(() => indexClaims(clips.flatMap((c) => c.claims)), [clips]);
  const quote = useMemo(() => chapterQuote(chapter, clips), [chapter, clips]);
  const choices = useMemo(() => quoteChoices(chapter, clips), [chapter, clips]);
  const flagged = chapter.paragraphs.filter((p) => p.flags.length > 0).length;

  function play(p: Paragraph) {
    const a = audio.current!;
    if (playing === p.id) return a.pause();
    const anchor = paragraphAudioAnchor(p, byId);
    const clip = anchor && clips.find((c) => c.claims.some((x) => x.id === anchor.id));
    if (!clip) return;
    const from = anchor.startMs / 1000;
    stopAt.current = Math.max(...p.claimIds.map((id) => byId[id]).filter((c) => c && clip.claims.includes(c)).map((c) => c.endMs)) / 1000;
    if (a.dataset.clip !== clip.id) {
      a.dataset.clip = clip.id;
      a.src = clip.audioUrl;
      // ยังไม่รู้ความยาวไฟล์ เลื่อนตอนนี้ Safari จะไม่จำ
      a.addEventListener("loadedmetadata", () => (a.currentTime = from), { once: true });
    } else a.currentTime = from;
    setPlaying(p.id);
    void a.play().catch(() => setPlaying(null));
  }

  async function run<T>(work: () => Promise<T>, fallback: string): Promise<T | undefined> {
    setBusy(true);
    setErr(null);
    try {
      return await work();
    } catch (e) {
      setErr(e instanceof Error ? e.message : fallback);
    } finally {
      setBusy(false);
    }
  }

  const patch = (body: object) =>
    postJson<{ chapter: Chapter }>("/api/chapter", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapterId: chapter.id, ...body }),
    });

  /** text ว่าง = เอาย่อหน้านี้ออกจากหนังสือ */
  async function save(id: string, text: string) {
    const paragraphs = chapter.paragraphs.flatMap((p) => (p.id !== id ? [p] : text ? [{ ...p, text, flags: [] }] : []));
    const res = await run(() => patch({ paragraphs }), "บันทึกไม่สำเร็จ");
    if (!res) return;
    setChapter(res.chapter);
    setEditing(false);
    success(text ? "แก้แล้ว" : "เอาออกแล้ว");
  }

  async function approve() {
    const res = await run(() => patch({ approved: true }), "ยืนยันไม่สำเร็จ");
    if (!res) return;
    setChapter(res.chapter);
    setAt(undefined);
    window.scrollTo({ top: 0 });
  }

  async function pickPhoto(f: File) {
    const p = chapter.paragraphs.find((x) => x.id === at);
    const anchor = p && paragraphAudioAnchor(p, byId);
    const clip = anchor && clips.find((c) => c.claims.some((x) => x.id === anchor.id));
    if (!clip) return;
    const pic = await run(() => forPrint(f).catch(() => Promise.reject(new Error("เปิดรูปนี้ไม่ได้ ลองเลือกรูปอื่น"))), "เปิดรูปไม่ได้");
    if (pic) setPhoto({ pic, url: URL.createObjectURL(pic.blob), clipId: clip.id, claimId: anchor.id });
  }

  async function chooseQuote(quoteId: string) {
    setQuoting(false);
    const res = await run(() => patch({ quoteId }), "เปลี่ยนไม่สำเร็จ");
    if (res) setChapter(res.chapter);
  }

  async function forget(clip: Clip) {
    setPendingDelete(null);
    const res = await run(
      () =>
        postJson<{ chapter?: Chapter }>("/api/forget", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clipId: clip.id, sessionId: chapter.sessionId, chapterId: chapter.id }),
        }),
      "ลบไม่สำเร็จ",
    );
    if (!res) return;
    setClips((cs) => cs.filter((c) => c.id !== clip.id));
    setPhotos((ps) => ps.filter((p) => p.clipId !== clip.id));
    if (res.chapter) setChapter(res.chapter);
    success("ลบเรื่องนี้แล้ว");
  }

  async function share() {
    const url = `${location.origin}/book/${bookToken}`;
    if (navigator.share) return void navigator.share({ title: `หนังสือของ${elderName}`, url }).catch(() => {});
    await navigator.clipboard.writeText(url);
    success("คัดลอกลิงก์แล้ว");
  }

  return (
    <Page width="read">
      <Link href={`/library?who=${chapter.sessionId}`} className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-earth-700 hover:text-earth-900">
        <ArrowLeft size={18} /> หน้าหลัก
      </Link>

      {chapter.approved && (
        <section className="app-card mb-6 p-6 sm:p-8">
          <h2 className="flex items-center gap-3 font-serif text-[1.6rem] leading-snug text-earth-900 sm:text-[1.9rem]">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-verified-600 text-paper-50">
              <Check size={22} strokeWidth={3} />
            </span>
            หนังสือพร้อมแล้ว
          </h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Link href={`/book/${bookToken}`} className="btn-warm flex min-h-14 items-center justify-center gap-2 rounded-2xl text-lg font-medium">
              <BookOpen size={20} /> เปิดหนังสือ
            </Link>
            <Button size="lg" variant="ghost" onClick={() => void share()}>
              <Send size={19} /> ส่งให้ครอบครัว
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-8 text-lg text-earth-800">
            <Link href={`/cover/${chapter.sessionId}`} className="flex min-h-12 items-center underline underline-offset-4">
              ใส่รูปปกและจัดเล่ม
            </Link>
            <Link href={`/interview/${chapter.sessionId}`} className="flex min-h-12 items-center underline underline-offset-4">
              เล่าเรื่องต่อไป
            </Link>
          </div>
        </section>
      )}

      <article className="app-card px-5 py-7 sm:px-12 sm:py-12">
        <p className="text-lg text-earth-700">เรื่องของ{elderName}</p>
        <h1 className="mb-5 font-serif text-[2rem] leading-[1.3] text-earth-900 sm:text-[2.5rem]">{chapter.title}</h1>
        {quote && (
          <div className="mb-6 flex items-end gap-3 border-y border-gold-300 py-4">
            <blockquote className="min-w-0 flex-1 font-book text-[1.3rem] leading-[1.75] text-earth-800">“{glue(quote.quote)}”</blockquote>
            {choices.length > 1 && (
              <button type="button" onClick={() => setQuoting(true)} className="min-h-11 shrink-0 font-medium text-gold-600 underline underline-offset-4">
                เปลี่ยน
              </button>
            )}
          </div>
        )}
        {flagged > 0 && (
          <div className="mb-5">
            <Notice tone="warn">
              <Highlight level="warn">ขีดเส้นหยัก</Highlight> คือคำที่ไม่ได้ยินในเสียงท่าน มี {flagged} จุด
            </Notice>
          </div>
        )}
        {err && (
          <div className="mb-5">
            <Notice tone="error">{err}</Notice>
          </div>
        )}

        <div className="-mx-3 space-y-1 sm:-mx-4">
          {chapter.paragraphs.map((p) => {
            const on = at === p.id;
            const pics = photos.filter((x) => photoHome(chapter.paragraphs, clips, x) === p.id);
            if (on && editing)
              return (
                <div key={p.id} className="space-y-3 rounded-2xl bg-gold-200/40 p-3 sm:p-4">
                  <textarea
                    autoFocus
                    aria-label="แก้ข้อความ"
                    className={`${inputClass} field-sizing-content min-h-28 font-book text-xl leading-relaxed`}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => save(p.id, draft.trim())} disabled={busy || !draft.trim()}>
                      <Check size={18} /> บันทึก
                    </Button>
                    <Button variant="ghost" onClick={() => setEditing(false)}>
                      ยกเลิก
                    </Button>
                    {chapter.paragraphs.length > 1 && (
                      <Button variant="quiet" className="ml-auto !px-3 text-red-700" onClick={() => save(p.id, "")} disabled={busy}>
                        <X size={18} /> เอาออก
                      </Button>
                    )}
                  </div>
                </div>
              );
            return (
              <div key={p.id} className={clsx("rounded-2xl px-3 py-2 transition sm:px-4", on ? "bg-gold-200/40" : "hover:bg-paper-200/60")}>
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => {
                    setAt(p.id);
                    setEditing(false);
                  }}
                  className="block w-full text-left font-book text-[1.3rem] leading-[1.85] text-earth-900 sm:text-[1.4rem]"
                >
                  {splitByFragments(p.text, flaggedFragments(p.flags)).map((part, i) =>
                    part.warn ? (
                      <Highlight key={i} level="warn" reason={p.flags[0]}>
                        {part.text}
                      </Highlight>
                    ) : (
                      <span key={i}>{glue(part.text)}</span>
                    ),
                  )}
                </button>
                {pics.length > 0 && (
                  <div className="my-2 flex flex-wrap gap-3">
                    {pics.map((x) => (
                      <button key={x.id} type="button" onClick={() => setPhoto({ photo: x })} className="group w-40 text-left sm:w-48">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={x.url} alt={x.caption || "รูปใต้ย่อหน้านี้"} className="aspect-[4/3] w-full rounded-xl border border-paper-300 object-cover object-[50%_30%] group-hover:border-gold-400" />
                        <span className="mt-1.5 flex items-start gap-1.5 text-earth-700">
                          <Pencil size={15} className="mt-1 shrink-0" aria-hidden /> {x.caption || "เขียนใต้รูป"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {on && (
                  <div className="mt-1.5 mb-1 flex flex-wrap gap-1 sm:gap-2">
                    {paragraphAudioAnchor(p, byId) && (
                      <Button variant="ghost" className="!px-3.5 sm:!px-5" onClick={() => play(p)}>
                        {playing === p.id ? <Pause size={18} /> : <Volume2 size={18} />} {playing === p.id ? "หยุด" : "ฟัง"}
                      </Button>
                    )}
                    <Button
                      variant="quiet"
                      className="!px-3 !text-earth-800 sm:!px-4"
                      onClick={() => {
                        setDraft(p.text);
                        setEditing(true);
                      }}
                    >
                      <Pencil size={17} /> แก้
                    </Button>
                    {paragraphAudioAnchor(p, byId) && (
                      <Button variant="quiet" className="!px-3 !text-earth-800 sm:!px-4" onClick={() => file.current?.click()} disabled={busy}>
                        <ImagePlus size={18} /> ใส่รูป
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </article>

      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        aria-label="เลือกรูป"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void pickPhoto(f);
        }}
      />
      {photo && (
        <PhotoSheet
          key={"photo" in photo ? photo.photo.id : photo.url}
          sessionId={chapter.sessionId}
          editing={photo}
          onClose={() => setPhoto(null)}
          onDone={(change) => {
            setPhoto(null);
            const id = "saved" in change ? change.saved.id : change.removed;
            setPhotos((ps) => ("removed" in change ? ps.filter((p) => p.id !== id) : ps.some((p) => p.id === id) ? ps.map((p) => (p.id === id ? change.saved : p)) : [...ps, change.saved]));
            success("saved" in change ? "บันทึกรูปแล้ว" : "เอารูปออกแล้ว");
          }}
        />
      )}
      <Sheet open={quoting} onClose={() => setQuoting(false)} title="ประโยคเปิดบท">
        <ul className="-mx-2 max-h-[55dvh] space-y-2 overflow-y-auto px-2">
          {choices.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                aria-pressed={c.id === quote?.id}
                onClick={() => void chooseQuote(c.id)}
                className={clsx(
                  "w-full rounded-2xl border-2 px-4 py-3 text-left font-book text-xl leading-relaxed text-earth-900 transition",
                  c.id === quote?.id ? "border-gold-500 bg-gold-200/50" : "border-paper-300 hover:border-gold-400",
                )}
              >
                {glue(c.quote)}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <audio
        ref={audio}
        className="hidden"
        onPause={() => setPlaying(null)}
        onTimeUpdate={(e) => e.currentTarget.currentTime >= stopAt.current && e.currentTarget.pause()}
      />

      {clips.length > 0 && (
        <section className="mt-6">
          <button
            type="button"
            aria-expanded={showClips}
            onClick={() => setShowClips(!showClips)}
            className="app-card flex min-h-16 w-full items-center gap-3 px-5 text-left text-lg font-semibold text-earth-900 sm:px-8"
          >
            <Volume2 size={21} className="text-gold-600" /> เสียงต้นฉบับ {clips.length} เรื่อง
            <ChevronDown size={20} className={clsx("ml-auto text-earth-500 transition", showClips && "rotate-180")} />
          </button>
          {showClips && (
            <ul className="mt-3 space-y-3">
              {clips.map((c) => (
                <ClipCard key={c.id} clip={c} region={region} busy={busy} onForget={() => setPendingDelete(c)} />
              ))}
            </ul>
          )}
        </section>
      )}

      {chapter.approved ? (
        <div className="mt-6">
          <FeedbackBox page="review" sessionId={chapter.sessionId} />
        </div>
      ) : (
        /*
         * ปุ่มเดียวของหน้านี้อยู่กับที่ตลอด ไม่ต้องเลื่อนหาท้ายหน้า
         * ใช้ class bottom-tabs เพื่อให้หน้าเผื่อที่ด้านล่างเอง แถบแท็บปกติถูกซ่อนในหน้านี้ (lib/chrome.ts)
         */
        <>
          <div className="h-24 max-lg:hidden" />
          <div
            className="bottom-tabs no-print fixed inset-x-0 bottom-0 z-50 border-t border-paper-300 bg-paper-50/97 px-4 pt-2.5"
            style={{ paddingBottom: "calc(0.625rem + env(safe-area-inset-bottom))" }}
          >
            <div className="mx-auto max-w-xl">
              <Button size="lg" className="w-full" onClick={approve} disabled={busy}>
                {busy ? <Loader2 size={20} className="animate-spin" /> : <Check size={20} />} ถูกต้องแล้ว ทำเป็นหนังสือ
              </Button>
            </div>
          </div>
        </>
      )}

      <Sheet
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title="ลบเรื่องนี้ถาวร?"
        description="เสียง ข้อความ และย่อหน้าในหนังสือที่มาจากเรื่องนี้จะหายไป กู้คืนไม่ได้"
        footer={
          <>
            <Button variant="danger" size="lg" disabled={busy} onClick={() => pendingDelete && forget(pendingDelete)}>
              <Trash2 size={18} /> ลบถาวร
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setPendingDelete(null)}>
              เก็บไว้ก่อน
            </Button>
          </>
        }
      >
        {pendingDelete && <p className="text-lg text-earth-900">{pendingDelete.question}</p>}
      </Sheet>
    </Page>
  );
}

/** เสียงหนึ่งเรื่อง · ข้อความเต็มและฟอร์มแก้คำอยู่หลัง "ดูข้อความ" */
function ClipCard({ clip, region, busy, onForget }: { clip: Clip; region?: Region; busy: boolean; onForget: () => void }) {
  const [wrong, setWrong] = useState("");
  const [right, setRight] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit() {
    setSending(true);
    try {
      const json = await postJson<{ saved?: boolean; reason?: string }>("/api/correct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asrText: wrong, humanText: right, region, clipId: clip.id, optIn }),
      });
      setSaved(json.saved ? `ขอบคุณ เก็บ “${right}” แล้ว` : (json.reason ?? "ยังไม่ได้เก็บ"));
      if (json.saved) {
        setWrong("");
        setRight("");
      }
    } catch (e) {
      setSaved(e instanceof Error ? e.message : "ส่งไม่สำเร็จ");
    }
    setSending(false);
  }

  return (
    <li className="app-card p-5 sm:px-8">
      <div className="mb-3 flex items-center gap-2">
        <h3 className="min-w-0 flex-1 text-lg leading-snug text-earth-900">
          <Phrases>{clip.question}</Phrases>
        </h3>
        <button
          type="button"
          onClick={onForget}
          disabled={busy}
          aria-label={`ลบเรื่อง ${clip.question}`}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-earth-500 hover:bg-red-50 hover:text-red-700"
        >
          <Trash2 size={19} />
        </button>
      </div>
      <AudioPlayer src={clip.audioUrl} clipId={clip.id} label={clip.question} compact />
      <details className="mt-1">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-gold-600 underline underline-offset-4">ดูข้อความ</summary>
        <p className="mt-1 leading-relaxed text-earth-800">{clip.transcript}</p>
        <div className="mt-4 grid gap-3 border-t border-paper-300 pt-4 sm:grid-cols-2">
          <input className={inputClass} value={wrong} onChange={(e) => setWrong(e.target.value)} aria-label="คำที่ AI ฟังผิด" placeholder="คำที่ AI ฟังผิด" />
          <input className={inputClass} value={right} onChange={(e) => setRight(e.target.value)} aria-label="ที่จริงท่านพูดว่า" placeholder="ที่จริงท่านพูดว่า" />
          {/* ไม่ติ๊กไว้ก่อน และไม่ติ๊กก็ส่งได้: เก็บเฉพาะคู่คำ ไม่เก็บเสียง */}
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-earth-700 sm:col-span-2">
            <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="h-5 w-5 shrink-0 accent-gold-600" />
            ให้ใช้เสียงช่วงคำนี้สอน AI ภาษาถิ่นด้วย
          </label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Button variant="ghost" onClick={submit} disabled={busy || sending || !wrong.trim() || !right.trim()}>
              {sending ? "กำลังส่ง" : "ส่งคำที่แก้"}
            </Button>
            {saved && (
              <span role="status" className="text-earth-800">
                {saved}
              </span>
            )}
          </div>
        </div>
      </details>
    </li>
  );
}
