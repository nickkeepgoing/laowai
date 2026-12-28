"use client";

/**
 * โหมดสัมภาษณ์ครอบครัว — หัวใจของ demo
 *
 * เส้นทาง: เลือกคำถาม → อัด (1-3 นาที) → AI ถอดเสียง + ดึง claim + เสนอคำถามต่อ
 *
 * สามอย่างที่หน้านี้ต้องสื่อให้กรรมการเห็นภายใน 60 วินาที:
 *   1. ขนาดไฟล์สดบนจอ → ตอบคำถาม mentor ว่า "กินแบตกับเน็ตไหม"
 *   2. การ์ด claim ที่ติดป้าย "ตรวจแล้ว" → เราไม่ได้เชื่อ AI ลอย ๆ
 *   3. ตัวเลข "ทิ้งไป N เพราะตรวจไม่ผ่าน" → ระบบจับ AI ตัวเองได้
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Mic,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import AudioPlayer from "@/components/AudioPlayer";
import StatPill from "@/components/StatPill";
import { Button, Card, LiveWaveform, Notice } from "@/components/ui";
import {
  estimateBytes,
  fmtBytes,
  fmtDuration,
  MAX_CLIP_MS,
  queueAdd,
  queueAll,
  queueRemove,
  useRecorder,
  type PendingClip,
} from "@/lib/recorder";
import type { Chapter, Clip, Session, Topic } from "@/lib/types";
import clsx from "clsx";
import { ApiError, postJson } from "@/lib/api";
import { Page, PageHeader, Phrases } from "@/components/layout";
import { useToast } from "@/components/toast";
import JourneySteps from "@/components/JourneySteps";
import TopicIcon from "@/components/TopicIcon";

type Mode = { gemini: string; storage: string };

export default function InterviewClient({
  session,
  topic,
  initialClips,
  draftId,
  homeHref,
  mode,
}: {
  session: Session;
  topic: Topic;
  /** เรื่องที่เล่าไว้ครั้งก่อน ๆ — ไม่มีตัวนี้ปุ่ม "ทำต่อ" จะเริ่มข้อ 1 ใหม่ทุกครั้ง */
  initialClips: Clip[];
  /** มีบทของหัวข้อนี้รอตรวจอยู่แล้ว — เรียบเรียงใหม่จะทับบทนั้น */
  draftId?: string;
  /** ปลายทางของ "พอแค่นี้ก่อน" — คนที่ยังไม่ล็อกอินไม่มีคลังให้กลับไป */
  homeHref: string;
  mode: Mode;
}) {
  const router = useRouter();
  const rec = useRecorder();

  const { success } = useToast();

  /** ข้อความคำถามที่ตอบแล้ว (รวมคลิปที่รออยู่ในคิว) — ใช้หาข้อถัดไป และแยก "ข้าม" ออกจาก "ตอบแล้ว" */
  const [answered, setAnswered] = useState(() => new Set(initialClips.map((c) => c.question)));
  const allAnswered = topic.questions.every((q) => answered.has(q.text));
  /** ข้อแรกที่ยังไม่ได้ตอบ นับจาก from แล้ววนกลับไปต้น · ตอบครบแล้วอยู่ที่เดิม */
  function nextUnanswered(from: number, done: Set<string>) {
    const n = topic.questions.length;
    for (let k = 0; k < n; k++) {
      const i = (from + k) % n;
      if (!done.has(topic.questions[i].text)) return i;
    }
    return from;
  }
  const [qIndex, setQIndex] = useState(() => nextUnanswered(0, answered));
  const [customQ, setCustomQ] = useState<string | null>(null);
  const [clips, setClips] = useState<Clip[]>(initialClips);
  const [dropped, setDropped] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);

  /**
   * หลานกดไปข้ออื่นทั้งที่ยังไม่ได้อัดข้อนี้ = ข้ามคำถาม
   * ข้อที่ถูกข้ามบ่อยคือข้อที่ถามยากหรือไม่เข้ากับท่าน ทีมจะเห็นที่ /admin/questions
   * ยิงแล้วลืม ถ้าส่งไม่ถึงก็ไม่กระทบการสัมภาษณ์
   */
  function noteSkip(fromIndex: number) {
    const from = topic.questions[fromIndex];
    const id = from?.id;
    if (!id || answered.has(from.text)) return;
    void fetch("/api/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "question_skipped", sessionId: session.id, questionId: id }),
    }).catch(() => {});
  }

  /**
   * พาสายตาผู้ใช้ไปยังสิ่งที่เพิ่งเปลี่ยน
   *
   * ⚠️ ปัญหาที่เจอจากการใช้จริง: การ์ดคำถามอยู่บนสุด แต่คำถามที่ AI เสนอ
   * อยู่ล่างสุด พอผู้ใช้กดเลือก ระบบเปลี่ยนคำถามบนสุดให้เรียบร้อย
   * แต่ผู้ใช้ยังมองอยู่ล่างสุด จึงไม่เห็นอะไรเกิดขึ้นเลย
   * แล้วสรุปเอาเองว่าระบบพัง ทั้งที่มันทำงานถูกต้อง
   *
   * งานที่ "เสร็จแล้วแต่ผู้ใช้ไม่รู้" มีค่าเท่ากับงานที่ไม่ได้ทำ
   */
  const questionRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const [flash, setFlash] = useState(false);

  /** เลื่อนไปที่การ์ดคำถาม แล้วกะพริบให้สะดุดตา */
  const focusQuestion = useCallback(() => {
    questionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(true);
    window.setTimeout(() => setFlash(false), 1800);
  }, []);

  /** กดเลือกคำถามที่ AI เสนอ — ต้องเห็นผลทันที ไม่ใช่เงียบหาย */
  const pickQuestion = useCallback(
    (q: string) => {
      setCustomQ(q);
      focusQuestion();
    },
    [focusQuestion]
  );
  const [composing, setComposing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [queued, setQueued] = useState(0);

  const question = customQ ?? topic.questions[qIndex]?.text ?? "เล่าเรื่องนี้ให้ฟังหน่อยได้ไหมคะ";
  // แสดงผลเฉพาะคลิปที่เพิ่งส่งในรอบนี้ ไม่งั้นเปิดมาทำต่อจะเจอผลของครั้งก่อนค้างอยู่
  const lastClip = clips.length > initialClips.length ? clips.at(-1)! : null;
  const blobUrl = useRef<string | null>(null);

  // ขนาดไฟล์ระหว่างอัดต้องประมาณจาก bitrate เพราะ Blob ยังไม่ปิด
  const liveBytes = estimateBytes(rec.ms);

  const refreshQueue = useCallback(async () => {
    setQueued((await queueAll())?.length ?? 0);
  }, []);
  // เปิดหน้ามา: ข้อที่อัดแล้วแต่ยังค้างอยู่ในเครื่องก็นับว่าตอบแล้ว ไม่ต้องถามท่านซ้ำ
  useEffect(() => {
    void queueAll().then((items) => {
      setQueued(items?.length ?? 0);
      const mine = (items ?? []).filter((it) => it.sessionId === session.id);
      if (mine.length === 0) return;
      const done = new Set([...initialClips.map((c) => c.question), ...mine.map((it) => it.question)]);
      setAnswered(done);
      setQIndex(nextUnanswered(0, done));
    });
    // ทำครั้งเดียวตอนเปิดหน้า
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** จดว่าข้อนี้ตอบแล้ว และเลื่อนไปข้อที่ยังไม่ได้ตอบ เพื่อให้หลานไม่ต้องคิดว่าจะกดอะไรต่อ */
  function markAnswered(q: string) {
    const done = new Set(answered).add(q);
    setAnswered(done);
    setCustomQ(null);
    setQIndex(nextUnanswered(qIndex, done));
  }

  /** ส่งคลิปหนึ่งคลิปไปยังผู้เล่า "เจ้าของคลิป" ไม่ใช่ผู้เล่าของหน้าที่เปิดอยู่ */
  async function upload(it: PendingClip) {
    const fd = new FormData();
    fd.set("audio", it.blob, "clip.webm");
    fd.set("question", it.question);
    fd.set("sessionId", it.sessionId);
    fd.set("durationMs", String(it.durationMs));
    // ใช้ทำสถิติคำถามที่ /admin/questions — ส่งแค่ที่มาและ id ไม่ได้ส่งอะไรเพิ่มจากเดิม
    fd.set("questionSource", it.source ?? "custom");
    if (it.questionId) fd.set("questionId", it.questionId);
    const json = await postJson<{ clip: Clip; droppedClaims?: number }>("/api/analyze", {
      method: "POST",
      body: fd,
    });
    if (it.sessionId !== session.id) return;
    setClips((c) => [...c, json.clip]);
    setDropped((d) => d + (json.droppedClaims ?? 0));
    // ถอดเสียงเสร็จแล้วผลอยู่ล่างสุด ถ้าไม่พาไปดู ผู้ใช้จะไม่รู้ว่าเสร็จ
    window.setTimeout(
      () => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      120
    );
  }

  /** ส่งคลิปที่เพิ่งอัด — ล้มเหลวแล้วไม่ทิ้ง ต้องเข้าคิวไว้ */
  async function send(blob: Blob, durationMs: number, q: string) {
    const bankQ = topic.questions.find((x) => x.text === q);
    const item: PendingClip = {
      id: crypto.randomUUID(),
      sessionId: session.id,
      question: q,
      durationMs,
      blob,
      createdAt: Date.now(),
      source: bankQ ? "bank" : clips.some((c) => c.nextQuestions.includes(q)) ? "ai_suggested" : "custom",
      questionId: bankQ?.id,
    };
    setAnalyzing(true);
    setErr(null);
    try {
      await upload(item);
      rec.reset();
      markAnswered(q);
    } catch (e) {
      // เน็ตหลุดกลางบ้านต่างจังหวัด — เรื่องที่ท่านเล่าต้องไม่หาย
      const why = e instanceof Error ? e.message : "ส่งไม่สำเร็จ";
      const saved = (await queueAdd(item)) !== null;
      await refreshQueue();
      if (saved) {
        // อยู่ในเครื่องแน่แล้วจึงเอาออกจากจอ ถ้าค้างไว้ คนจะกดส่งซ้ำและได้เรื่องเดียวกันสองคลิป
        rec.reset();
        markAnswered(q);
        const reached = e instanceof ApiError && e.reachedServer;
        setErr(
          why +
            (reached
              ? " — เก็บคลิปไว้ในเครื่องแล้ว กดส่งคิวใหม่ได้เลย"
              : " — เก็บคลิปไว้ในเครื่องแล้ว กดส่งคิวอีกครั้งได้เมื่อเน็ตกลับมา")
        );
      } else {
        // เบราว์เซอร์ไม่ให้เก็บไฟล์ (เช่นโหมดส่วนตัว) คลิปอยู่บนจอที่เดียว ห้ามล้าง
        setErr(why + " — เครื่องนี้เก็บคลิปสำรองไม่ได้ อย่าเพิ่งปิดหน้านี้ แล้วกดส่งอีกครั้ง");
      }
    } finally {
      setAnalyzing(false);
    }
  }

  /** ส่งทุกคลิปที่ค้างในเครื่อง — คลิปที่ยังส่งไม่ได้อยู่ในคิวเหมือนเดิม ไม่เพิ่มซ้ำ */
  async function flushQueue() {
    setAnalyzing(true);
    setErr(null);
    let others = 0;
    try {
      for (const it of (await queueAll()) ?? []) {
        try {
          await upload(it);
          await queueRemove(it.id);
          if (it.sessionId !== session.id) others++;
        } catch (e) {
          setErr((e instanceof Error ? e.message : "ส่งไม่สำเร็จ") + " — คลิปยังอยู่ในเครื่อง ลองส่งคิวอีกครั้งได้");
          // เน็ตยังไม่มา ไม่ต้องลองต่อ · แต่ถ้าเซิร์ฟเวอร์ปฏิเสธแค่คลิปนี้ คลิปอื่นต้องได้ไปต่อ
          if (!(e instanceof ApiError && e.reachedServer)) break;
        }
      }
    } finally {
      await refreshQueue();
      setAnalyzing(false);
    }
    if (others > 0) success(`ส่ง ${others} คลิปเข้าเรื่องของผู้เล่าคนอื่นที่อัดค้างไว้แล้ว`);
  }

  async function compose() {
    setComposing(true);
    setErr(null);
    try {
      const json = await postJson<{ chapter: Chapter }>("/api/compose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          title: topic.title,
          elderName: session.elderName,
        }),
      });
      router.push(`/review/${json.chapter.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เรียบเรียงไม่สำเร็จ");
      setComposing(false);
    }
  }

  if (rec.blob && !blobUrl.current) blobUrl.current = URL.createObjectURL(rec.blob);
  if (!rec.blob) blobUrl.current = null;

  // กำลังอัดหรือมีเสียงที่ยังไม่ได้ส่ง: เปลี่ยนคำถามตอนนี้ เสียงจะไปผูกกับคำถามผิดข้อ
  const locked = rec.state === "recording" || rec.state === "done" || analyzing;

  const verifiedCount = clips.flatMap((c) => c.claims).length;

  return (
    <Page width="read">
      <JourneySteps at={1} className="mb-5" />
      <div className="mb-5">
        <PageHeader
          eyebrow={
            <span className="flex items-center gap-2">
              <TopicIcon id={topic.id} size={26} /> {topic.title}
            </span>
          }
          title={`กำลังฟัง${session.elderName}เล่า`}
        />
      </div>

      {mode.gemini === "mock" && (
        <div className="mb-5">
          <Notice tone="warn">
            โหมดสาธิต — ยังไม่ได้ต่อ Gemini จริง ผลที่เห็นเป็นข้อมูลตัวอย่าง
          </Notice>
        </div>
      )}

      {/* ── คำถาม ── */}
      <div ref={questionRef} className="elder-scale scroll-mt-28">
        <Card
          className={
            flash
              ? "text-center ring-2 ring-gold-400 transition-shadow duration-300 sm:p-9"
              : "text-center transition-shadow duration-300 sm:p-9"
          }
        >
          {customQ ? (
            <p className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-gold-200/70 px-3 py-1 text-sm font-medium text-earth-800">
              <Sparkles size={14} />
              คำถามต่อที่ AI เสนอ — อ่านให้ท่านฟังแล้วกดอัด
            </p>
          ) : (
            <p className="mb-3 text-lg text-earth-700">
              {allAnswered
                ? `ตอบครบทั้ง ${topic.questions.length} ข้อแล้ว เรียบเรียงเป็นบทได้เลย หรือเล่าเพิ่มก็ได้`
                : `คำถามที่ ${qIndex + 1} จาก ${topic.questions.length} · ${answered.has(question) ? "เล่าแล้ว เล่าเพิ่มได้" : "อ่านให้ท่านฟัง"}`}
            </p>
          )}
          <p className="font-serif text-[1.6rem] leading-[1.45] text-earth-900 sm:text-[2.1rem]" style={{ fontWeight: 700 }}>
            <Phrases>{question}</Phrases>
          </p>
        </Card>
      </div>

      {/* ── อัด ── */}
      <Card className="mt-4">
        {rec.state === "recording" && (
          <>
            <LiveWaveform level={rec.level} active />
            <div className="mb-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              <span className="text-2xl font-bold tabular-nums text-earth-900">{fmtDuration(rec.ms)}</span>
              <span className="text-earth-500">·</span>
              {/* ตัวเลขนี้คือคำตอบของคำถาม mentor เรื่องเน็ตกับแบต */}
              <span className="tabular-nums text-earth-700">ประมาณ {fmtBytes(liveBytes)}</span>
              <span className="text-earth-500">·</span>
              <span className="text-earth-500">
                หยุดเองที่ {fmtDuration(MAX_CLIP_MS)}
              </span>
            </div>
          </>
        )}

        {rec.state !== "done" ? (
          <div className="flex flex-col items-center gap-4">
            {rec.state === "recording" ? (
              <Button variant="danger" size="lg" className="max-lg:hidden" onClick={rec.stop}>
                <Square size={18} /> หยุดอัด
              </Button>
            ) : (
              <button
                type="button"
                onClick={rec.start}
                disabled={analyzing}
                className="group flex flex-col items-center gap-4 rounded-3xl px-4 pt-3 disabled:opacity-40"
              >
                <span className="grid h-24 w-24 place-items-center rounded-full btn-warm sm:h-28 sm:w-28 ring-8 ring-gold-200/60 transition group-hover:scale-105">
                  <Mic size={42} />
                </span>
                <span className="text-2xl font-bold text-earth-900">กดอัดคำตอบ</span>
              </button>
            )}
            <label className="cursor-pointer text-earth-700 underline decoration-paper-400 hover:text-earth-900">
              หรืออัปโหลดไฟล์เสียง
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && rec.useFile(e.target.files[0])}
              />
            </label>
            <p className="text-center text-sm text-earth-500">
              <Phrases>ส่งเสียงหลังกดหยุดเท่านั้น 3 นาทีใช้เน็ตราว 0.7 MB</Phrases>
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {blobUrl.current && (
              <AudioPlayer src={blobUrl.current} clipId="draft" label="คำตอบที่เพิ่งอัด" />
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                disabled={analyzing}
                onClick={() => rec.blob && send(rec.blob, rec.ms, question)}
              >
                {analyzing ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> AI กำลังฟัง…
                  </>
                ) : (
                  <>
                    <Check size={18} /> ใช้คำตอบนี้
                  </>
                )}
              </Button>
              <span className="text-sm text-earth-700">
                {rec.blob ? fmtBytes(rec.blob.size) : ""}
              </span>
              <Button variant="quiet" size="sm" onClick={rec.reset} disabled={analyzing}>
                <Trash2 size={14} /> อัดใหม่
              </Button>
            </div>
          </div>
        )}

        {err && (
          <div className="mt-4">
            <Notice tone="error">{err}</Notice>
          </div>
        )}

        {queued > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Notice tone="warn">
              มีคลิปรออัปโหลด {queued} คลิป เก็บไว้ในเครื่องแล้ว เรื่องของท่านไม่หาย
            </Notice>
            <Button variant="ghost" size="sm" onClick={flushQueue} disabled={analyzing}>
              ส่งคิวอีกครั้ง
            </Button>
          </div>
        )}
      </Card>

      {/* เดินหน้า/ถอยหลังด้วยคำ ไม่ใช่จุดเล็ก ๆ ที่ต้องเดาว่าคืออะไร · อยู่ใต้ปุ่มอัด ให้มือถือเห็นคำถามกับปุ่มอัดในจอเดียว */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {customQ ? (
          <Button variant="ghost" size="md" disabled={locked} onClick={() => setCustomQ(null)}>
            <ArrowLeft size={16} /> กลับไปคำถามเดิม
          </Button>
        ) : (
          <>
            <Button
              variant="ghost"
              size="md"
              disabled={locked || qIndex === 0}
              onClick={() => setQIndex(qIndex - 1)}
            >
              <ArrowLeft size={16} /> ก่อนหน้า
            </Button>
            <Button
              variant="ghost"
              size="md"
              disabled={locked || qIndex === topic.questions.length - 1}
              onClick={() => {
                noteSkip(qIndex);
                setQIndex(qIndex + 1);
              }}
            >
              {answered.has(question) ? "ข้อถัดไป" : "ข้ามข้อนี้"} <ArrowRight size={16} />
            </Button>
          </>
        )}
      </div>

      {/* ── ผลจาก AI ── */}
      {lastClip && (
        <div ref={resultRef} className="scroll-mt-24">
        <Card className="mt-5">
          <h2 className="mb-3 font-serif text-[1.7rem] text-earth-900">
            สิ่งที่ AI ได้ยิน
          </h2>
          <p className="mb-5 rounded-xl border border-paper-300 bg-paper-200 p-4 leading-relaxed text-earth-800">
            {lastClip.transcript}
          </p>

          <h3 className="text-xl text-earth-900">ใจความที่เก็บได้</h3>
          <p className="mb-3 text-earth-700">ทุกข้อตรวจแล้วว่าท่านพูดจริง</p>
          <ul className="space-y-2">
            {lastClip.claims.map((c) => (
              <li
                key={c.id}
                className="rounded-xl border border-verified-400/25 bg-verified-600/10 p-3"
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2
                    size={16}
                    className="mt-1 shrink-0 text-verified-400"
                    aria-label="ตรวจแล้ว"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-earth-900">{c.summary}</p>
                    <p className="mt-1 text-sm text-earth-700">“{c.quote}”</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {dropped > 0 && (
            <p className="mt-4 flex items-start gap-2 text-sm text-earth-700">
              <CheckCircle2 size={15} className="mt-1 shrink-0 text-verified-600" aria-hidden />
              ระบบตัดออกให้แล้ว {dropped} ข้อ เพราะไม่ตรงกับคำที่ท่านพูดจริง
            </p>
          )}

          {lastClip.nextQuestions.length > 0 && (
            <>
              <h3 className="mt-8 text-xl text-earth-900">ถามต่อจากที่ท่านเพิ่งเล่า</h3>
              <p className="mb-3 text-earth-700">AI คิดคำถามให้จากเรื่องนี้ กดเลือกข้อที่อยากถาม</p>
              <div className="flex flex-col gap-2">
                {lastClip.nextQuestions.map((q, i) => {
                  const picked = customQ === q;
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={locked}
                      onClick={() => pickQuestion(q)}
                      aria-pressed={picked}
                      className={clsx(
                        "flex items-start gap-2.5 rounded-xl border px-4 py-3 text-left transition",
                        picked
                          ? "border-gold-400 bg-gold-200/60 text-earth-900"
                          : "border-paper-300 bg-paper-200 text-earth-800 hover:border-gold-400/60"
                      )}
                    >
                      {/* เครื่องหมายถูกคือหลักฐานว่าการกดของผู้ใช้ไปถึงระบบแล้ว */}
                      {picked && (
                        <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-verified-600" />
                      )}
                      <span className="flex-1">{q}</span>
                    </button>
                  );
                })}
              </div>
              {customQ && (
                <button
                  type="button"
                  onClick={focusQuestion}
                  className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-2xl btn-warm px-4 py-2 text-sm font-medium transition"
                >
                  <ArrowUp size={14} />
                  ขึ้นไปอ่านคำถามนี้ให้ท่านฟัง แล้วกดอัด
                </button>
              )}
            </>
          )}
        </Card>
        </div>
      )}

      {/* ── เรียบเรียง ── */}
      {clips.length > 0 && (
        <section id="compose" className="app-card mt-7 scroll-mt-28 p-6 sm:p-7">
          <h2 className="font-serif text-[1.7rem] text-earth-900">ทำเป็นหนังสือ</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatPill label="เรื่องที่เก็บแล้ว" value={clips.length} />
            <StatPill label="ข้อมูลที่ตรวจแล้ว" value={verifiedCount} tone="good" />
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-4">
          <Button size="lg" onClick={compose} disabled={composing}>
            {composing ? (
              <>
                <Loader2 size={18} className="animate-spin" /> กำลังเรียบเรียง…
              </>
            ) : (
              <>
                <BookOpen size={18} /> {draftId ? "เรียบเรียงใหม่" : "เรียบเรียงเป็นบทหนังสือ"}
              </>
            )}
          </Button>
          <span className="text-earth-700">
            {draftId ? (
              <>
                บทนี้มีร่างรอตรวจอยู่ ถ้าเรียบเรียงใหม่ ที่แก้ไว้จะถูกแทนที่{" "}
                <Link href={`/review/${draftId}`} className="font-medium text-gold-600 underline underline-offset-4">
                  ไปตรวจร่างเดิม
                </Link>
              </>
            ) : (
              "คุณได้อ่านทวนก่อนเป็นหนังสือ"
            )}
          </span>
          </div>
        </section>
      )}

      {/* ซ่อนตอนมีเสียงค้างบนจอ ไม่งั้นกดออกแล้วเรื่องที่เพิ่งเล่าหาย */}
      {!locked && (
        <p className="mt-8 border-t border-paper-300 pt-5 text-earth-700">
          <Link href={homeHref} className="inline-flex min-h-11 items-center font-medium text-gold-600 underline underline-offset-4">
            พอแค่นี้ก่อน
          </Link>
          <span className="block text-sm text-earth-500">
            {clips.length > 0 ? "เรื่องที่เล่าแล้วเก็บไว้ครบ กลับมาเล่าต่อได้ทุกเมื่อ" : "กลับมาเริ่มเมื่อไรก็ได้"}
          </span>
        </p>
      )}

      {/* มือถือ: ปุ่มหยุดอยู่กับนิ้วโป้งตลอดตอนอัด (class bottom-tabs ทำให้หน้าเผื่อที่ด้านล่างเอง) */}
      {rec.state === "recording" && (
        <div
          className="bottom-tabs no-print fixed inset-x-0 bottom-0 z-50 border-t border-paper-300 bg-paper-50/97 px-4 pt-2.5 lg:hidden"
          style={{ paddingBottom: "calc(0.625rem + env(safe-area-inset-bottom))" }}
        >
          <Button variant="danger" size="lg" className="w-full" onClick={rec.stop}>
            <Square size={18} /> หยุดอัด · <span className="tabular-nums">{fmtDuration(rec.ms)}</span>
          </Button>
        </div>
      )}
    </Page>
  );
}
