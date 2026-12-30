"use client";

/**
 * หน้าอัดเสียง — จอเดียว ทีละเรื่อง
 *
 *   ถาม+อัด → เลือกเสียงที่จะใช้ → (AI ถอดเสียง) → อ่านสิ่งที่ท่านเล่า แล้วเลือกคำถามต่อ
 *
 * ทุกจังหวะมีปุ่มทองปุ่มเดียว คือสิ่งที่ควรกดต่อ ปุ่มอื่นเล็กและจางกว่า
 * ปุ่มอัดสามปุ่มอยู่ที่เดิมเสมอ (ซ้าย กลาง ขวา) เปลี่ยนแค่หน้าที่ มือจึงไม่ต้องหา
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, FileAudio, ListMusic, Loader2, Mic, MicOff, Pause, RotateCcw, Square, Trash2, X } from "lucide-react";
import clsx from "clsx";
import AudioPlayer from "@/components/AudioPlayer";
import Sheet from "@/components/Sheet";
import { Button, LiveWave, Notice } from "@/components/ui";
import { Phrases } from "@/components/layout";
import { useToast } from "@/components/toast";
import { ApiError, postJson } from "@/lib/api";
import { fmtDuration, MAX_CLIP_MS, queueAdd, queueAll, queueRemove, useRecorder, type PendingClip, type Take } from "@/lib/recorder";
import { sayAs, type Speaker } from "@/lib/speaker";
import type { Chapter, Clip, Topic } from "@/lib/types";
import QuestionSheet from "./QuestionSheet";
import StoriesSheet from "./StoriesSheet";

export default function InterviewClient({
  elder,
  speaker,
  topic,
  topics,
  followUps,
  initialClips,
  draftId,
  homeHref,
  demo,
}: {
  elder: { id: string; name: string };
  speaker: Speaker;
  topic: Topic;
  topics: { id: string; title: string }[];
  followUps: string[];
  /** เรื่องที่เล่าไว้ครั้งก่อน ๆ ในหัวข้อนี้ */
  initialClips: Clip[];
  /** มีบทของหัวข้อนี้รอตรวจอยู่แล้ว — ทำใหม่จะทับบทนั้น */
  draftId?: string;
  /** คนที่ยังไม่ล็อกอินไม่มีหน้าหลักให้กลับไป */
  homeHref: string;
  demo: boolean;
}) {
  const router = useRouter();
  const rec = useRecorder();
  const { success } = useToast();

  const [clips, setClips] = useState<Clip[]>(initialClips);
  /** ข้อความคำถามที่ตอบแล้ว รวมคลิปที่ยังรอส่งในเครื่อง */
  const [answered, setAnswered] = useState(() => new Set(initialClips.map((c) => c.question)));
  const [question, setQuestion] = useState(() => nextUnanswered(topic, "", answered) ?? followUps[0] ?? topic.questions[0]?.text ?? "มีเรื่องไหนที่ยังไม่ได้เล่าไหมคะ");
  /** เรื่องที่เพิ่งถอดเสียงเสร็จ — มีค่า = จอนี้แสดงสิ่งที่ท่านเล่าแทนหน้าอัด */
  const [heard, setHeard] = useState<Clip | null>(null);
  const [pickId, setPickId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [composing, setComposing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [queued, setQueued] = useState(0);
  const [sheet, setSheet] = useState<"questions" | "stories" | "cancel" | null>(null);

  const say = useCallback((q: string) => sayAs(q, speaker), [speaker]);
  const on = rec.state !== "idle";
  const take = rec.takes.find((t) => t.id === pickId) ?? rec.takes.at(-1);
  /** มีเสียงที่ยังไม่ได้ส่ง ออกจากหน้าตอนนี้แล้วเสียงท่านหาย */
  const unsaved = on || rec.takes.length > 0;

  useEffect(() => {
    if (!unsaved) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [unsaved]);

  // เปิดหน้ามา: ข้อที่อัดแล้วแต่ยังค้างอยู่ในเครื่องก็นับว่าตอบแล้ว ไม่ต้องถามท่านซ้ำ
  useEffect(() => {
    if (window.location.hash === "#compose") setSheet("stories");
    void queueAll().then((items) => {
      setQueued(items?.length ?? 0);
      const mine = (items ?? []).filter((it) => it.sessionId === elder.id).map((it) => it.question);
      if (mine.length === 0) return;
      const done = new Set([...initialClips.map((c) => c.question), ...mine]);
      setAnswered(done);
      setQuestion((q) => (done.has(q) ? (nextUnanswered(topic, "", done) ?? q) : q));
    });
    // ทำครั้งเดียวตอนเปิดหน้า
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function ask(q: string) {
    setQuestion(q);
    setHeard(null);
    setErr(null);
    setSheet(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** ข้ามไปข้อถัดไปทั้งที่ยังไม่ได้อัด — ข้อที่ถูกข้ามบ่อยคือข้อที่ถามยาก ทีมดูได้ที่ /admin/questions */
  function skip() {
    const id = topic.questions.find((q) => q.text === question)?.id;
    if (id && !answered.has(question)) {
      void fetch("/api/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "question_skipped", sessionId: elder.id, questionId: id }),
      }).catch(() => {});
    }
    const next = nextUnanswered(topic, question, answered) ?? followUps.find((q) => q !== question && !answered.has(q));
    if (next) ask(next);
    else setSheet("questions");
  }

  /** ส่งคลิปหนึ่งคลิปไปยังผู้เล่า "เจ้าของคลิป" ไม่ใช่ผู้เล่าของหน้าที่เปิดอยู่ */
  async function upload(it: PendingClip): Promise<Clip> {
    const fd = new FormData();
    fd.set("audio", it.blob, "clip.webm");
    fd.set("question", it.question);
    fd.set("sessionId", it.sessionId);
    fd.set("durationMs", String(Math.round(it.durationMs)));
    fd.set("questionSource", it.source ?? "custom");
    if (it.questionId) fd.set("questionId", it.questionId);
    if (it.topic) fd.set("topic", it.topic);
    const { clip } = await postJson<{ clip: Clip }>("/api/analyze", { method: "POST", body: fd });
    if (it.sessionId === elder.id && (it.topic ?? topic.title) === topic.title) setClips((c) => [...c, clip]);
    return clip;
  }

  /** ใช้เสียงครั้งที่เลือก — ส่งไม่สำเร็จแล้วไม่ทิ้ง เข้าคิวในเครื่องไว้ */
  async function send(t: Take) {
    const bankQ = topic.questions.find((x) => x.text === question);
    const suggested = followUps.includes(question) || clips.some((c) => c.nextQuestions.includes(question));
    const item: PendingClip = {
      id: crypto.randomUUID(),
      sessionId: elder.id,
      question,
      durationMs: t.ms,
      blob: t.blob,
      createdAt: Date.now(),
      source: bankQ ? "bank" : suggested ? "ai_suggested" : "custom",
      questionId: bankQ?.id,
      topic: topic.title,
    };
    setSending(true);
    setErr(null);
    const done = new Set(answered).add(question);
    try {
      const clip = await upload(item);
      rec.clear();
      setAnswered(done);
      setHeard(clip);
      window.scrollTo({ top: 0 });
    } catch (e) {
      // เน็ตหลุดกลางบ้านต่างจังหวัด — เรื่องที่ท่านเล่าต้องไม่หาย
      const why = e instanceof Error ? e.message : "ส่งไม่สำเร็จ";
      if ((await queueAdd(item)) !== null) {
        // อยู่ในเครื่องแน่แล้วจึงเอาออกจากจอ ถ้าค้างไว้ คนจะกดส่งซ้ำและได้เรื่องเดียวกันสองคลิป
        rec.clear();
        setAnswered(done);
        setQueued((await queueAll())?.length ?? 1);
        setQuestion((q) => nextUnanswered(topic, q, done) ?? q);
        setErr(why);
      } else {
        // เบราว์เซอร์ไม่ให้เก็บไฟล์ (เช่นโหมดส่วนตัว) คลิปอยู่บนจอที่เดียว ห้ามล้าง
        setErr(`${why} เครื่องนี้เก็บสำรองไม่ได้ อย่าเพิ่งปิดหน้านี้ แล้วกดอีกครั้ง`);
      }
    } finally {
      setSending(false);
    }
  }

  /** ส่งทุกคลิปที่ค้างในเครื่อง — คลิปที่ยังส่งไม่ได้อยู่ในคิวเหมือนเดิม */
  async function flushQueue() {
    setSending(true);
    setErr(null);
    let sent = 0;
    for (const it of (await queueAll()) ?? []) {
      try {
        await upload(it);
        await queueRemove(it.id);
        sent++;
      } catch (e) {
        setErr(e instanceof Error ? e.message : "ส่งไม่สำเร็จ");
        // เน็ตยังไม่มา ไม่ต้องลองต่อ · แต่ถ้าเซิร์ฟเวอร์ปฏิเสธแค่คลิปนี้ คลิปอื่นต้องได้ไปต่อ
        if (!(e instanceof ApiError && e.reachedServer)) break;
      }
    }
    setQueued((await queueAll())?.length ?? 0);
    setSending(false);
    if (sent > 0) success(`ส่งแล้ว ${sent} เรื่อง`);
  }

  async function compose() {
    setComposing(true);
    setErr(null);
    try {
      const { chapter } = await postJson<{ chapter: Chapter }>("/api/compose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: elder.id, title: topic.title, elderName: elder.name }),
      });
      router.push(`/review/${chapter.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ทำบทไม่สำเร็จ ลองอีกครั้ง");
      setComposing(false);
    }
  }

  async function forget(id: string) {
    try {
      await postJson("/api/forget", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clipId: id, sessionId: elder.id }),
      });
      setClips((c) => c.filter((x) => x.id !== id));
      if (heard?.id === id) setHeard(null);
      success("ลบเรื่องนี้แล้ว");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ลบไม่สำเร็จ");
      setSheet(null);
    }
  }

  const problem = rec.error ?? err;

  return (
    <div className="app-shell full-screen">
      <main className="mx-auto flex min-h-dvh max-w-3xl flex-col px-5 pb-5 sm:px-8">
        {/* ── แถวบน: ออก · คุยกับใครเรื่องอะไร · เรื่องที่เล่าแล้ว — ซ่อนปุ่มออกตอนมีเสียงค้าง ไม่งั้นเสียงหาย ── */}
        <div className="flex min-h-16 items-center gap-2 pt-1">
          <Link
            href={homeHref}
            aria-label="กลับหน้าหลัก"
            className={clsx("-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-earth-700 hover:bg-paper-200", unsaved && "invisible")}
          >
            <ArrowLeft size={22} />
          </Link>
          <p className="min-w-0 flex-1 truncate text-center text-lg text-earth-700">
            <strong className="font-semibold text-earth-900">{elder.name}</strong> · {topic.title}
          </p>
          <button
            type="button"
            onClick={() => setSheet("stories")}
            aria-label={`เรื่องที่เล่าแล้ว ${clips.length} เรื่อง`}
            className={clsx("-mr-2 flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 font-semibold text-earth-900 hover:bg-paper-200", (unsaved || clips.length === 0) && "invisible")}
          >
            <ListMusic size={22} /> {clips.length}
          </button>
        </div>

        {demo && (
          <p className="mx-auto mt-1 rounded-full bg-warn-200/60 px-4 py-1 text-sm text-warn-900">โหมดสาธิต ผลที่เห็นเป็นข้อมูลตัวอย่าง</p>
        )}

        {heard ? (
          <Heard
            clip={heard}
            say={say}
            nextInTopic={nextUnanswered(topic, heard.question, answered)}
            onAsk={ask}
            onRetry={() => ask(heard.question)}
            onMore={() => setSheet("questions")}
            count={clips.length}
            composing={composing}
            onCompose={() => (draftId ? setSheet("stories") : void compose())}
            err={err}
          />
        ) : (
          <>
            {/* ── คำถาม ── */}
            <div className="flex flex-1 flex-col items-center justify-center gap-5 py-6 text-center">
              <h1 className="font-serif text-[1.9rem] leading-[1.45] text-earth-900 sm:text-[2.6rem]">
                <Phrases>{say(question)}</Phrases>
              </h1>
              <button
                type="button"
                onClick={() => setSheet("questions")}
                className={clsx("inline-flex min-h-12 items-center gap-1.5 rounded-full border border-paper-400 px-5 text-earth-800 transition hover:border-gold-400", (unsaved || sending) && "invisible")}
              >
                เลือกคำถามอื่น <ChevronDown size={18} />
              </button>
            </div>

            {/* ── เครื่องอัด ── */}
            <section aria-label="เครื่องอัดเสียง" className="rounded-3xl border border-paper-300 bg-paper-50 px-5 pt-5 pb-6 shadow-[0_18px_50px_-30px_rgba(87,70,52,0.55)] sm:px-9">
              {problem && (
                <div className="mb-4">
                  <Notice tone="error">{problem}</Notice>
                </div>
              )}
              {sending ? (
                <p role="status" className="flex min-h-64 flex-col items-center justify-center gap-4 text-xl text-earth-900">
                  <Loader2 size={40} className="animate-spin text-gold-500" /> กำลังถอดเสียง
                </p>
              ) : !on && take ? (
                <Takes
                  takes={rec.takes}
                  pick={take}
                  onPick={setPickId}
                  onRemove={rec.removeTake}
                  onAgain={() => {
                    setPickId(null);
                    void rec.start();
                  }}
                  onUse={() => void send(take)}
                />
              ) : (
                <>
                  <LiveWave levels={rec.levels} live={rec.state === "recording"} />
                  <p className="mt-2 text-center" role="status">
                    <span className={clsx("font-serif text-[2.6rem] leading-none tabular-nums", on ? "text-earth-900" : "text-earth-400")}>{fmtDuration(rec.ms)}</span>
                    <span className="mt-1.5 flex min-h-7 items-center justify-center gap-1.5 text-earth-700">
                      {rec.state === "paused" ? (
                        "พักอยู่"
                      ) : rec.quiet && rec.state === "recording" ? (
                        <span className="flex items-center gap-1.5 font-semibold text-warn-900">
                          <MicOff size={18} /> แทบไม่ได้ยิน ขยับมือถือเข้าใกล้ท่าน
                        </span>
                      ) : on && rec.ms > MAX_CLIP_MS - 30_000 ? (
                        `เหลืออีก ${fmtDuration(MAX_CLIP_MS - rec.ms)}`
                      ) : null}
                    </span>
                  </p>

                  <div className="mt-3 grid grid-cols-3 items-start">
                    {on ? (
                      <Side
                        label={rec.state === "paused" ? "อัดต่อ" : "พัก"}
                        strong={rec.state === "paused"}
                        onClick={rec.state === "paused" ? rec.resume : rec.pause}
                      >
                        {rec.state === "paused" ? <Mic size={24} /> : <Pause size={24} />}
                      </Side>
                    ) : (
                      <label className={SIDE}>
                        <span className={SIDE_DISC}>
                          <FileAudio size={24} />
                        </span>
                        ใช้ไฟล์เสียง
                        <input
                          type="file"
                          accept="audio/*"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void rec.addFile(f);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}

                    <button
                      type="button"
                      onClick={on ? rec.stop : () => void rec.start()}
                      disabled={rec.state === "starting"}
                      className="group flex flex-col items-center gap-2.5 text-xl font-bold text-earth-900 disabled:opacity-60"
                    >
                      <span className="relative grid h-24 w-24 place-items-center rounded-full btn-warm transition group-hover:scale-[1.03] group-active:scale-95">
                        {rec.state === "recording" && <span aria-hidden className="absolute -inset-2 rounded-full border-[3px] border-gold-400" />}
                        {on && rec.state !== "starting" ? <Square size={34} fill="currentColor" /> : <Mic size={42} />}
                      </span>
                      {on && rec.state !== "starting" ? "เล่าจบแล้ว" : "อัดเสียง"}
                    </button>

                    {on ? (
                      <Side label="ยกเลิก" onClick={() => setSheet("cancel")}>
                        <X size={24} />
                      </Side>
                    ) : (
                      <Side label="ข้ามข้อนี้" onClick={skip}>
                        <ArrowRight size={24} />
                      </Side>
                    )}
                  </div>
                </>
              )}
            </section>
          </>
        )}

        {queued > 0 && !on && !sending && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-warn-500/50 bg-warn-200/50 py-2 pr-2 pl-5 text-warn-900">
            {queued} เรื่องยังอยู่ในเครื่องนี้
            <Button variant="ghost" onClick={flushQueue}>
              ส่งตอนนี้
            </Button>
          </div>
        )}
      </main>

      <QuestionSheet
        open={sheet === "questions"}
        onClose={() => setSheet(null)}
        elder={elder}
        topic={topic}
        topics={topics}
        current={question}
        answered={answered}
        followUps={[...new Set([...clips.toReversed().flatMap((c) => c.nextQuestions), ...followUps])].filter((q) => !answered.has(q)).slice(0, 6)}
        say={say}
        onAsk={ask}
      />
      <StoriesSheet
        open={sheet === "stories"}
        onClose={() => setSheet(null)}
        title={topic.title}
        clips={clips}
        say={say}
        draftId={draftId}
        composing={composing}
        err={err}
        onCompose={() => void compose()}
        onForget={forget}
      />
      <Sheet
        open={sheet === "cancel"}
        onClose={() => setSheet(null)}
        title="ทิ้งเสียงที่กำลังอัด?"
        footer={
          <>
            <Button
              variant="danger"
              size="lg"
              onClick={() => {
                rec.cancel();
                setSheet(null);
              }}
            >
              <Trash2 size={18} /> ทิ้งเลย
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setSheet(null)}>
              อัดต่อ
            </Button>
          </>
        }
      />
    </div>
  );
}

/** ข้อแรกที่ยังไม่ได้ตอบ นับจากข้อถัดจาก after แล้ววนกลับไปต้น · ตอบครบแล้วคืน undefined */
function nextUnanswered(topic: Topic, after: string, done: Set<string>): string | undefined {
  const qs = topic.questions.map((q) => q.text);
  const i = qs.indexOf(after) + 1;
  return [...qs.slice(i), ...qs.slice(0, i)].find((q) => q !== after && !done.has(q));
}

const SIDE = "flex cursor-pointer flex-col items-center gap-2 pt-4 text-earth-800 focus-visible:underline has-[:focus-visible]:underline";
const SIDE_DISC = "grid h-15 w-15 place-items-center rounded-full border border-paper-400 bg-paper-100 text-earth-800 transition hover:border-gold-400";

function Side({ label, strong, onClick, children }: { label: string; strong?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={clsx(SIDE, strong && "font-bold")}>
      <span className={clsx(SIDE_DISC, strong && "border-2 !border-gold-500 !bg-gold-200")}>{children}</span>
      {label}
    </button>
  );
}

/** อัดเสร็จแล้ว: ฟัง เลือกครั้งที่ดีที่สุด หรืออัดเพิ่ม — ครั้งเก่าไม่หายจนกว่าจะลบเอง */
function Takes({
  takes,
  pick,
  onPick,
  onRemove,
  onAgain,
  onUse,
}: {
  takes: Take[];
  pick: Take;
  onPick: (id: string) => void;
  onRemove: (id: string) => void;
  onAgain: () => void;
  onUse: () => void;
}) {
  return (
    <div className="space-y-5">
      {takes.length > 1 && (
        <div role="radiogroup" aria-label="เลือกเสียงที่จะใช้" className="flex flex-wrap justify-center gap-2">
          {takes.map((t, i) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={t.id === pick.id}
              onClick={() => onPick(t.id)}
              className={clsx(
                "inline-flex min-h-12 items-center gap-2 rounded-full border-2 px-4 tabular-nums transition",
                t.id === pick.id ? "border-gold-500 bg-gold-200 font-semibold text-earth-900" : "border-paper-300 text-earth-700",
              )}
            >
              {t.id === pick.id && <Check size={17} strokeWidth={3} />} ครั้งที่ {i + 1} · {fmtDuration(t.ms)}
            </button>
          ))}
        </div>
      )}
      <AudioPlayer key={pick.id} src={pick.url} clipId="draft" label="เสียงที่เพิ่งอัด" />
      <Button size="lg" className="w-full" onClick={onUse}>
        <Check size={22} /> ใช้เสียงนี้
      </Button>
      <div className="flex justify-center gap-3">
        <Button variant="ghost" onClick={onAgain}>
          <RotateCcw size={18} /> อัดอีกครั้ง
        </Button>
        <Button variant="quiet" onClick={() => onRemove(pick.id)}>
          <Trash2 size={18} /> ลบ
        </Button>
      </div>
    </div>
  );
}

/** สิ่งที่ท่านเพิ่งเล่า แล้วถามอะไรต่อ — คำถามแรกมาจากเรื่องที่เพิ่งเล่า เลือกไว้ให้แล้ว */
function Heard({
  clip,
  say,
  nextInTopic,
  onAsk,
  onRetry,
  onMore,
  count,
  composing,
  onCompose,
  err,
}: {
  clip: Clip;
  say: (q: string) => string;
  nextInTopic?: string;
  onAsk: (q: string) => void;
  onRetry: () => void;
  onMore: () => void;
  count: number;
  composing: boolean;
  onCompose: () => void;
  err: string | null;
}) {
  const options = [...clip.nextQuestions.slice(0, 3), ...(nextInTopic ? [nextInTopic] : [])];
  const [next, setNext] = useState(options[0] ?? "");
  const [all, setAll] = useState(false);
  const long = clip.transcript.length > 260;
  const unclear = clip.claims.length === 0;

  return (
    <div className="flex-1 py-5">
      <article className="app-card p-6 sm:p-9">
        <h1 className="text-lg leading-snug font-semibold text-earth-700">
          <Phrases>{say(clip.question)}</Phrases>
        </h1>
        <p className={clsx("mt-3 font-book text-[1.35rem] leading-[1.85] text-earth-900 sm:text-[1.5rem]", long && !all && "line-clamp-5")}>
          {clip.transcript || "ไม่ได้ยินเสียงพูดในคลิปนี้"}
        </p>
        {long && (
          <button type="button" onClick={() => setAll(!all)} className="min-h-11 font-medium text-gold-600 underline underline-offset-4">
            {all ? "ย่อ" : "อ่านทั้งหมด"}
          </button>
        )}
        <div className="mt-4">
          <AudioPlayer src={clip.audioUrl} clipId={clip.id} label={clip.question} compact />
        </div>
      </article>

      {unclear ? (
        <div className="mt-6 space-y-3 text-center">
          <p className="text-lg text-earth-800">เสียงไม่ชัดพอจะเก็บเป็นเรื่อง</p>
          <Button size="lg" className="w-full" onClick={onRetry}>
            <Mic size={20} /> อัดข้อนี้อีกครั้ง
          </Button>
        </div>
      ) : (
        <>
          <h2 className="mt-8 mb-3 font-serif text-2xl text-earth-900">ถามต่อ</h2>
          <div role="radiogroup" aria-label="คำถามต่อไป" className="space-y-2.5">
            {options.map((q) => (
              <button
                key={q}
                type="button"
                role="radio"
                aria-checked={q === next}
                onClick={() => setNext(q)}
                className={clsx(
                  "flex w-full items-start gap-3 rounded-2xl border-2 px-4 py-3.5 text-left text-lg leading-snug transition",
                  q === next ? "border-gold-500 bg-gold-200/60 text-earth-900" : "border-paper-300 bg-paper-50 text-earth-800 hover:border-gold-400",
                )}
              >
                <span className={clsx("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2", q === next ? "border-gold-600 bg-gold-600 text-paper-50" : "border-paper-400")}>
                  {q === next && <Check size={15} strokeWidth={3.5} />}
                </span>
                {say(q)}
              </button>
            ))}
          </div>
          {err && (
            <div className="mt-4">
              <Notice tone="error">{err}</Notice>
            </div>
          )}
          <Button size="lg" className="mt-5 w-full" onClick={() => (next ? onAsk(next) : onMore())}>
            <Mic size={20} /> {next ? "ถามข้อนี้" : "เลือกคำถาม"}
          </Button>
          <div className="mt-3 flex flex-wrap justify-center gap-x-2">
            {next && (
              <Button variant="quiet" onClick={onMore}>
                คำถามอื่น
              </Button>
            )}
            <Button variant="quiet" className="!text-earth-800" disabled={composing} onClick={onCompose}>
              {composing ? <Loader2 size={18} className="animate-spin" /> : <BookOpen size={18} />}
              {composing ? "กำลังทำบท" : `ทำเป็นหนังสือจาก ${count} เรื่อง`}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
