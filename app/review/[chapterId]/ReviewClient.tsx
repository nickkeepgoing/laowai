"use client";

/**
 * หน้าตรวจ — มนุษย์เป็นคนตัดสินใจ AI ไม่มีสิทธิ์พิมพ์อะไรเอง
 *
 * 4 อย่างที่หน้านี้ทำ และทั้ง 4 คือคำตอบของสิ่งที่ mentor ถาม:
 *
 * 1. ไฮไลต์เหลือง — ประโยคที่ระบบจับได้ว่า AI เขียนเกินจากเสียงต้นฉบับ
 * 2. คลิกย่อหน้า → เสียงจริงเล่นที่วินาทีนั้น (หลักฐานว่าไม่ได้แต่ง)
 * 3. แก้คำที่ถอดผิด → เข้า dataset ภาษาถิ่น (mentor แนะเรื่องนี้ตรง ๆ)
 * 4. ปุ่มลืม → ลบคลิป claim ย่อหน้า และ correction พร้อมกัน
 */

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  Loader2,
  Pencil,
  ShieldCheck,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import AudioPlayer, { type AudioPlayerHandle } from "@/components/AudioPlayer";
import Highlight from "@/components/Highlight";
import StatPill from "@/components/StatPill";
import { Button, Card, Notice, inputClass } from "@/components/ui";
import Sheet from "@/components/Sheet";
import FeedbackBox from "@/components/FeedbackBox";
import { Page, PageHeader, Phrases } from "@/components/layout";
import { useToast } from "@/components/toast";
import JourneySteps from "@/components/JourneySteps";
import { indexClaims, paragraphAudioAnchor } from "@/lib/verify";
import type { Chapter, Clip, Paragraph, Region } from "@/lib/types";

/** ดึงข้อความในเครื่องหมายคำพูดออกจาก flag เพื่อเอาไปไฮไลต์ในย่อหน้า */
function flaggedFragments(flags: string[]): string[] {
  return flags
    .map((f) => f.match(/["“”'](.+?)["“”']/)?.[1]?.trim())
    .filter((s): s is string => Boolean(s && s.length > 3));
}

/**
 * จุดเริ่มของ "หางประโยค" ราว 14 ตัวอักษรที่ผูกให้อยู่บรรทัดเดียวกับไอคอน
 * ไม่งั้นบรรทัดสุดท้ายเหลือคำเดียวค้างข้างไอคอน · ไม่ตัดหน้าสระ/วรรณยุกต์ที่เกาะตัวก่อนหน้า
 */
function tailStart(text: string): number {
  let i = Math.max(0, text.length - 14);
  while (i > 0 && /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(text[i])) i--;
  return i;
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
  initialPairs,
  siteUrl,
}: {
  chapter: Chapter;
  clips: Clip[];
  elderName: string;
  region?: Region;
  initialPairs: number;
  siteUrl: string;
}) {
  const [chapter, setChapter] = useState(initialChapter);
  const [clips, setClips] = useState(initialClips);
  const [pairs, setPairs] = useState(initialPairs);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /**
   * ⚠️ ของเดิมมี state ชื่อ note เก็บข้อความผลลัพธ์แล้วไม่เคยล้าง
   * ข้อความ "บันทึกแล้ว" จึงค้างและกองทับกันจนกว่าจะเปลี่ยนหน้า
   * กฎใหม่: ผลที่จบแล้ว -> toast · สภาพที่ยังเป็นอยู่ -> <Notice> ในหน้า
   */
  const { success, announce } = useToast();
  /** คลิปที่กำลังรอการยืนยันลบ — ประกาศเป็น state ไม่ใช่ confirm() ที่บล็อกทั้งหน้า */
  const [pendingDelete, setPendingDelete] = useState<Clip | null>(null);
  const [approved, setApproved] = useState(initialChapter.approved);

  const players = useRef<Record<string, AudioPlayerHandle | null>>({});

  const allClaims = useMemo(() => clips.flatMap((c) => c.claims), [clips]);
  const byId = useMemo(() => indexClaims(allClaims), [allClaims]);
  /** claimId → clip ที่เป็นเจ้าของ เพื่อรู้ว่าต้องสั่งเครื่องเล่นตัวไหน */
  const clipOfClaim = useMemo(() => {
    const m: Record<string, Clip> = {};
    for (const c of clips) for (const cl of c.claims) m[cl.id] = c;
    return m;
  }, [clips]);

  const flaggedCount = chapter.paragraphs.filter(
    (p) => p.flags.length > 0,
  ).length;

  /** คลิกย่อหน้า → เล่นเสียงต้นฉบับที่วินาทีที่ประโยคนั้นมา */
  function playParagraph(p: Paragraph) {
    const anchor = paragraphAudioAnchor(p, byId);
    if (!anchor) return;
    const clip = clipOfClaim[anchor.id];
    if (!clip) return;
    players.current[clip.id]?.seek(anchor.startMs);
    announce(`กำลังเล่นเสียงต้นฉบับของย่อหน้านี้ ${clip.question}`);
  }

  function startEdit(p: Paragraph) {
    setEditing(p.id);
    setDraft(p.text);
  }

  async function saveParagraph(id: string) {
    setBusy(true);
    setErr(null);
    try {
      const next = chapter.paragraphs.map((p) =>
        p.id === id ? { ...p, text: draft.trim(), flags: [] } : p,
      );
      const res = await fetch("/api/chapter", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chapterId: chapter.id, paragraphs: next }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "บันทึกไม่สำเร็จ");
      setChapter(json.chapter);
      setEditing(null);
      success("บันทึกการแก้แล้ว — ไฮไลต์ของย่อหน้านี้ถูกปลดเพราะคนตรวจแล้ว");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/chapter", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chapterId: chapter.id, approved: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "ยืนยันไม่สำเร็จ");
      setChapter(json.chapter);
      setApproved(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ยืนยันไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function forget(clip: Clip) {
    // การยืนยันย้ายไปอยู่ใน <Sheet> แล้ว ฟังก์ชันนี้ทำงานอย่างเดียว
    setPendingDelete(null);
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/forget", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clipId: clip.id,
          sessionId: chapter.sessionId,
          chapterId: chapter.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "ลบไม่สำเร็จ");
      setClips((cs) => cs.filter((c) => c.id !== clip.id));
      if (json.chapter) setChapter(json.chapter);
      setPairs((n) => Math.max(0, n - (json.removedCorrections ?? 0)));
      success(
        `ลบแล้ว — ย่อหน้าในหนังสือหายไป ${json.removedParagraphs} ย่อหน้า และข้อมูลการแก้คำ ${json.removedCorrections ?? 0} รายการ`,
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ลบไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  const approveButton = (
    <Button
      size="lg"
     
      className="max-lg:w-full"
      onClick={approve}
      disabled={busy}
    >
      {busy ? (
        <>
          <Loader2 size={18} className="animate-spin" /> กำลังบันทึก…
        </>
      ) : (
        <>
          <Check size={18} /> ตรวจแล้ว ยืนยันเนื้อหานี้
        </>
      )}
    </Button>
  );

  return (
    <Page width="read">
      <JourneySteps at={approved ? 4 : 2} className="mb-7" />
      <div className="mb-6">
        <PageHeader eyebrow={`เรื่องของ${elderName}`} title={chapter.title} subtitle={approved ? "ยืนยันแล้ว เปิดหนังสือหรือแก้เพิ่มได้" : "อ่านทวน ตรงไหนไม่ใช่ก็แก้ได้ แล้วกดยืนยัน"} />

        <div className="mt-4 flex flex-wrap gap-2">
          <StatPill
            label="ย่อหน้าที่มีหลักฐาน"
            value={`${chapter.paragraphs.length}/${chapter.paragraphs.length}`}
            tone="good"
          />
          {flaggedCount > 0 && (
            <StatPill label="ต้องตรวจ" value={flaggedCount} tone="warn" />
          )}
          {pairs > 0 && <StatPill label="คำถิ่นที่คุณช่วยแก้" value={pairs} />}
        </div>
      </div>

      {flaggedCount > 0 && (
        <div className="mb-5">
          <Notice tone="warn">
            <strong className="text-warn-900">
              มี {flaggedCount} ย่อหน้าที่ระบบจับได้ว่า AI เขียนเกินจากเสียงต้นฉบับ
            </strong>{" "}
            — ส่วนที่ขีดเส้นหยักคือคำที่ไม่มีอยู่ในเสียงจริง กดฟังเทียบแล้วแก้หรือลบได้
          </Notice>
        </div>
      )}

      {err && (
        <div className="mb-5">
          <Notice tone="error">{err}</Notice>
        </div>
      )}

      {/* ── บทหนังสือ: อ่านต่อเนื่องเหมือนหน้าหนังสือ กล่องมีเฉพาะย่อหน้าที่ต้องตรวจ ── */}
      <Card className="max-sm:p-4">
        <p className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-paper-300 pb-3 text-earth-700">
          <span className="inline-flex items-center gap-1.5">
            <Volume2 size={16} aria-hidden /> ฟังเสียงจริง
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Pencil size={15} aria-hidden /> แก้ข้อความ
          </span>
        </p>
        <div className="space-y-3">
          {chapter.paragraphs.map((p) => {
            const frags = flaggedFragments(p.flags);
            const anchor = paragraphAudioAnchor(p, byId);
            const isEditing = editing === p.id;

            return (
              <div
                key={p.id}
                className={
                  p.flags.length > 0
                    ? "rounded-xl border border-warn-500/40 bg-warn-900/10 p-4"
                    : undefined
                }
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <textarea
                      className={`${inputClass} min-h-28 font-serif text-lg leading-relaxed`}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => saveParagraph(p.id)}
                        disabled={busy}
                      >
                        <Check size={14} /> บันทึก
                      </Button>
                      <Button
                        size="sm"
                        variant="quiet"
                        onClick={() => setEditing(null)}
                      >
                        <X size={14} /> ยกเลิก
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="text-xl leading-[1.8] text-earth-900">
                      {splitByFragments(
                        p.flags.length
                          ? p.text
                          : p.text.slice(0, tailStart(p.text)),
                        frags,
                      ).map((part, i) =>
                        part.warn ? (
                          <Highlight key={i} level="warn" reason={p.flags[0]}>
                            {part.text}
                          </Highlight>
                        ) : (
                          <span key={i}>{keepRepeat(part.text)}</span>
                        ),
                      )}
                      {/* ปุ่มต่อท้ายบรรทัด ไม่กินแถวเพิ่ม · -my ให้เป้ากดสูง 44px โดยไม่ดันบรรทัด */}
                      {p.flags.length === 0 && (
                        <span className="whitespace-nowrap">
                          {keepRepeat(p.text.slice(tailStart(p.text)))}
                          <span className="-my-3 ml-1 inline-flex align-middle text-earth-500">
                            {anchor && (
                              <button
                                type="button"
                                onClick={() => playParagraph(p)}
                                aria-label="ฟังเสียงจริงของย่อหน้านี้"
                                className="grid h-11 w-11 place-items-center rounded-full hover:bg-paper-200 hover:text-earth-900"
                              >
                                <Volume2 size={18} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEdit(p)}
                              aria-label="แก้ข้อความของย่อหน้านี้"
                              className="grid h-11 w-11 place-items-center rounded-full hover:bg-paper-200 hover:text-earth-900"
                            >
                              <Pencil size={16} />
                            </button>
                          </span>
                        </span>
                      )}
                    </p>

                    {p.flags.length > 0 && (
                      <ul className="mt-3 space-y-1">
                        {p.flags.map((f, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-sm text-warn-900"
                          >
                            <AlertTriangle
                              size={14}
                              className="mt-0.5 shrink-0"
                            />
                            {f}
                          </li>
                        ))}
                      </ul>
                    )}

                    {p.flags.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {anchor && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => playParagraph(p)}
                            title={`เล่นที่ ${(anchor.startMs / 1000).toFixed(1)} วินาที`}
                          >
                            <Volume2 size={14} /> ฟังเสียงจริง
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="quiet"
                          onClick={() => startEdit(p)}
                        >
                          <Pencil size={14} /> แก้ข้อความ
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* ── เสียงต้นฉบับ + แก้คำที่ถอดผิด ── */}
      <h2 className="mt-12 font-serif text-[1.7rem] text-earth-900">เสียงต้นฉบับทั้งหมด</h2>
      <p className="mt-1 mb-5 text-earth-700">
        ถ้าท่านเผลอเล่าเรื่องที่ไม่อยากให้บันทึก กด &quot;ลืมเรื่องนี้&quot; แล้วหายทั้งเสียง ข้อความ
        และย่อหน้าในหนังสือ
      </p>
      <div className="space-y-4">
        {clips.map((clip) => (
          <ClipCard
            key={clip.id}
            clip={clip}
            region={region}
            registerPlayer={(h) => (players.current[clip.id] = h)}
            onForget={() => setPendingDelete(clip)}
            onCorrection={() => setPairs((n) => n + 1)}
            busy={busy}
          />
        ))}
      </div>

      {/* ── ยืนยัน ── */}
      <Card className="mt-12">
        <h2 className="flex items-center gap-2.5 font-serif text-[1.7rem] text-earth-900">
          <ShieldCheck size={26} className="text-verified-600" />
          {approved ? "เสร็จแล้ว หนังสือพร้อมเปิด" : "ยืนยันก่อนทำหนังสือ"}
        </h2>
        <p className="mt-2 text-earth-700">
          {approved
            ? `ในหน้าหนังสือกดแชร์ให้พี่น้องฟังเสียงของ${elderName}ได้เลย`
            : "AI ไม่มีสิทธิ์พิมพ์อะไรเอง หนังสือจะเกิดเมื่อคนในครอบครัวกดยืนยันเท่านั้น"}
        </p>

        {approved ? (
          <div className="mt-5 flex flex-wrap items-center gap-4">
            {/* มือถือมีปุ่มนี้ในแถบล่างแล้ว */}
            <a
              href={`/book/${chapter.shareToken}`}
              className="hidden items-center gap-2 rounded-2xl btn-warm px-6 py-3.5 text-lg font-medium transition lg:inline-flex"
            >
              <BookOpen size={18} /> เปิดหนังสือ
            </a>
            <span className="break-all text-sm text-earth-500">
              {siteUrl}/book/{chapter.shareToken}
            </span>
            <a
              href={`/interview/${chapter.sessionId}`}
              className="inline-flex min-h-12 items-center font-medium text-gold-600 underline underline-offset-4"
            >
              เล่าเรื่องต่อไป
            </a>
            <a
              href="/library"
              className="inline-flex min-h-12 items-center text-earth-700 underline underline-offset-4"
            >
              กลับหน้าหลัก
            </a>
          </div>
        ) : (
          <div className="mt-5 hidden lg:block">{approveButton}</div>
        )}
      </Card>
      {/* ช่วงที่เพิ่งผ่านทั้งเส้นทางมาคือช่วงที่จำได้ชัดที่สุดว่าตรงไหนติดขัด */}
      {approved && (
        <div className="mt-6">
          <FeedbackBox page="review" sessionId={chapter.sessionId} />
        </div>
      )}
      {/*
       * มือถือ: ปุ่มยืนยันอยู่กับนิ้วโป้งตลอด ไม่ต้องเลื่อนหาท้ายหน้า
       * ใช้ class bottom-tabs เพื่อให้หน้าเผื่อที่ด้านล่างเอง แถบแท็บปกติถูกซ่อนในหน้านี้ (lib/chrome.ts)
       */}
      <div
        className="bottom-tabs no-print fixed inset-x-0 bottom-0 z-50 border-t border-paper-300 bg-paper-50/97 px-4 pt-2.5 lg:hidden"
        style={{
          paddingBottom: "calc(0.625rem + env(safe-area-inset-bottom))",
        }}
      >
        {approved ? (
          <a
            href={`/book/${chapter.shareToken}`}
            className="flex min-h-14 items-center justify-center gap-2 rounded-2xl btn-warm text-lg font-medium"
          >
            <BookOpen size={18} /> เปิดหนังสือ
          </a>
        ) : (
          approveButton
        )}
      </div>
      {/*
       * ยืนยันการลบ — แทน window.confirm() ที่แสดงได้แค่ข้อความเปล่า
       * การลบนี้ลบพร้อมกัน 4 ชั้นและกู้คืนไม่ได้ ครอบครัวควรเห็นเป็นรายการว่าจะเสียอะไรบ้าง
       */}
      <Sheet
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title="ลบเรื่องนี้ทั้งหมดถาวร?"
        description={
          pendingDelete
            ? `คำตอบของคำถาม "${pendingDelete.question}" จะถูกลบออกจากระบบ`
            : undefined
        }
        footer={
          <>
            <Button
              variant="danger"
              size="lg"
              disabled={busy}
              onClick={() => pendingDelete && forget(pendingDelete)}
            >
              <Trash2 size={18} /> ลบถาวร
            </Button>
            <Button
              variant="ghost"
              size="lg"
              onClick={() => setPendingDelete(null)}
            >
              เก็บไว้ก่อน
            </Button>
          </>
        }
      >
        <ul className="space-y-2 text-earth-700">
          {[
            "ไฟล์เสียงต้นฉบับ",
            "ข้อมูลที่ AI ดึงไว้จากคลิปนี้",
            "ย่อหน้าในหนังสือที่อ้างคลิปนี้",
            "ข้อมูลการแก้คำที่ผูกกับคลิปนี้",
          ].map((x) => (
            <li key={x} className="flex items-start gap-2.5">
              <Trash2 size={16} className="mt-1 shrink-0 text-red-600" />
              {x}
            </li>
          ))}
        </ul>
        <p className="mt-4 font-medium text-red-700">กู้คืนไม่ได้</p>
      </Sheet>
    </Page>
  );
}

/** "ๆ" ต้องอยู่ติดคำที่มันซ้ำ ห้ามขึ้นต้นบรรทัด */
const keepRepeat = (t: string) => t.replaceAll(" ๆ", "\u00a0ๆ");

/* ───────────────── การ์ดเสียง 1 คลิป + ฟอร์มแก้คำที่ถอดผิด ───────────────── */

function ClipCard({
  clip,
  region,
  registerPlayer,
  onForget,
  onCorrection,
  busy,
}: {
  clip: Clip;
  region?: Region;
  registerPlayer: (h: AudioPlayerHandle | null) => void;
  onForget: () => void;
  onCorrection: () => void;
  busy: boolean;
}) {
  const [wrong, setWrong] = useState("");
  const [right, setRight] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit() {
    setSending(true);
    try {
      const res = await fetch("/api/correct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asrText: wrong,
          humanText: right,
          region,
          clipId: clip.id,
          optIn,
        }),
      });
      const json = await res.json();
      if (json.saved) {
        setSaved(`เก็บไว้แล้ว — "${wrong}" → "${right}"`);
        setWrong("");
        setRight("");
        onCorrection();
      } else {
        setSaved(json.reason ?? json.error ?? "ยังไม่ได้เก็บ");
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Card>
      <h3 className="mb-4 text-xl leading-snug text-earth-900"><Phrases>{clip.question}</Phrases></h3>
      <AudioPlayer
        ref={registerPlayer}
        src={clip.audioUrl}
        clipId={clip.id}
        label={clip.question}
      />
      <details className="group mt-2">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-gold-600 underline underline-offset-4">
          อ่านที่ AI ถอดได้ และแก้คำที่ผิด
        </summary>
        <p className="mt-1 leading-relaxed text-earth-800">
          {clip.transcript}
        </p>
        <div className="mt-3 space-y-3 rounded-xl border border-paper-300 bg-paper-200 p-4">
          <p className="text-sm text-earth-700">
            ทุกคำที่คุณแก้ทำให้เราถอดเสียงภาษาถิ่นได้แม่นขึ้นสำหรับครอบครัวอื่น —
            เราเก็บเฉพาะคู่ข้อความ ไม่เก็บเสียงและไม่เก็บชื่อ
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-sm text-earth-700">
                AI ถอดว่า
              </span>
              <input
                className={inputClass}
                value={wrong}
                onChange={(e) => setWrong(e.target.value)}
                placeholder="ซาวด์บาท"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm text-earth-700">
                ที่จริงท่านพูดว่า
              </span>
              <input
                className={inputClass}
                value={right}
                onChange={(e) => setRight(e.target.value)}
                placeholder="ซาวบาท"
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-start gap-2 text-sm text-earth-700">
            <input
              type="checkbox"
              checked={optIn}
              onChange={(e) => setOptIn(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              ยินยอมให้เก็บช่วงเสียงของคำนี้ไว้พัฒนาการถอดเสียงภาษาถิ่นด้วย (ไม่ติ๊กก็ช่วยเราได้
              เพราะเราเก็บคู่ข้อความอยู่แล้ว)
            </span>
          </label>

          <div className="flex items-center gap-3">
            <Button
              size="sm"
              onClick={submit}
              disabled={busy || sending || !wrong.trim() || !right.trim()}
            >
              {sending ? "กำลังเก็บ…" : "ส่งคำที่แก้"}
            </Button>
            {saved && (
              <span className="text-sm text-earth-800">{saved}</span>
            )}
          </div>
        </div>
      </details>

      <Button
        size="sm"
        variant="quiet"
        className="-ml-3 text-red-700"
        onClick={onForget}
        disabled={busy}
      >
        <Trash2 size={14} /> ลืมเรื่องนี้
      </Button>
    </Card>
  );
}
