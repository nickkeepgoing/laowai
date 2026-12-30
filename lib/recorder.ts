"use client";

/**
 * อัดเสียงในเบราว์เซอร์ + คิวอัปโหลดใน IndexedDB
 *
 * ออกแบบมาเพื่อตอบคำถามที่ mentor ถามแล้วทีมตอบไม่ได้:
 * "เปิดแอปทิ้งเป็นชั่วโมงเพื่ออัด มันกินแบตกับเน็ตไหม"
 *
 * คำตอบในตัวสถาปัตยกรรม:
 *   1. ไม่มีการเปิดไมค์ทิ้งไว้เป็นชั่วโมง — อัดทีละคำถาม 1-3 นาทีแล้วหยุด
 *   2. opus 32 kbps → 3 นาที ≈ 0.7 MB
 *   3. ไม่สตรีมขึ้นเน็ตตอนอัด — อัดเก็บในเครื่องก่อน แล้วค่อยอัปโหลด
 *   4. อัปโหลดไม่สำเร็จ → เข้าคิวใน IndexedDB ไม่เสียเรื่องที่ท่านเล่า
 *      (บ้านที่มีผู้สูงอายุมักเน็ตไม่ดี ข้อนี้คือความเป็นไปได้จริง ไม่ใช่ลูกเล่น)
 */

import { useCallback, useEffect, useRef, useState } from "react";

/** 32 kbps พอสำหรับเสียงพูด และทำให้ไฟล์เล็กพอสำหรับเน็ตบ้านนอก */
export const AUDIO_BITRATE = 32_000;

/** จำกัดความยาวต่อคลิป ตรงกับที่ /api/analyze ปฏิเสธคลิปเกิน 5 นาที */
export const MAX_CLIP_MS = 3 * 60_000;

export function pickMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return "";
}

export const fmtDuration = (ms: number) =>
  `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;

/* ──────────────────────────── React hook ──────────────────────────── */

export type RecorderState = "idle" | "starting" | "recording" | "paused";

/** เสียงหนึ่งครั้งที่อัด — คำถามเดียวอัดได้หลายครั้งแล้วเลือกอันที่ดีที่สุด อันเก่าไม่หายจนกว่าจะลบเอง */
export type Take = { id: string; blob: Blob; ms: number; url: string };

/** เก็บระดับเสียงหนึ่งค่าทุกกี่ ms = ความเร็วที่คลื่นวิ่ง */
const LEVEL_EVERY = 70;

export function useRecorder() {
  const [state, setState] = useState<RecorderState>("idle");
  const [ms, setMs] = useState(0);
  const [takes, setTakes] = useState<Take[]>([]);
  const [error, setError] = useState<string | null>(null);
  /** เงียบหรือเบามาตลอด 4 วินาทีหลัง — เตือนก่อนที่จะเล่าจบแล้วพบว่าไม่ติด */
  const [quiet, setQuiet] = useState(false);
  /** ระดับเสียง 0–1 ตั้งแต่เริ่มอัด · เป็น ref เพราะเปลี่ยนวินาทีละสิบกว่าครั้ง ไม่ควร render ใหม่ทั้งหน้า */
  const levels = useRef<number[]>([]);

  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);
  const raf = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  /** เวลาที่อัดไปแล้วก่อนพักครั้งล่าสุด กับเวลาที่เริ่มช่วงนี้ */
  const banked = useRef(0);
  const t0 = useRef(0);
  const drop = useRef(false);

  const elapsed = () => banked.current + (rec.current?.state === "recording" ? Date.now() - t0.current : 0);

  const cleanup = useCallback(() => {
    clearInterval(timer.current);
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop()); // ปล่อยไมค์ ไฟแสดงสถานะดับ = ไม่กินแบตต่อ
    void audioCtx.current?.close();
    void wake.current?.release().catch(() => {});
    stream.current = audioCtx.current = wake.current = null;
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const start = useCallback(async () => {
    if (rec.current && rec.current.state !== "inactive") return;
    setState("starting");
    setError(null);
    setQuiet(false);
    setMs(0);
    chunks.current = [];
    levels.current = [];
    banked.current = 0;
    drop.current = false;

    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          // ผู้สูงอายุพูดเบา ต้องให้เบราว์เซอร์ช่วยดันระดับเสียงขึ้น
          autoGainControl: true,
        },
      });
      stream.current = s;
      // จอดับ = มือถือส่วนใหญ่หยุดอัด ท่านเล่าไปเรื่อย ๆ โดยไม่มีใครแตะจอ จึงต้องกันจอดับไว้
      void navigator.wakeLock
        ?.request("screen")
        .then((w) => {
          if (stream.current === s) wake.current = w;
          else void w.release();
        })
        .catch(() => {});

      const mimeType = pickMimeType();
      const r = new MediaRecorder(s, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: AUDIO_BITRATE });
      rec.current = r;
      r.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.current.push(e.data);
      };
      // รวมกรณีมีสายเข้าหรือหูฟังหลุดกลางคัน: เบราว์เซอร์สั่งหยุดเอง เสียงก่อนหน้านั้นยังอยู่ครบ
      r.onstop = () => {
        const blob = new Blob(chunks.current, { type: mimeType || "audio/webm" });
        const length = banked.current;
        cleanup();
        setState("idle");
        if (drop.current || blob.size === 0) {
          levels.current = [];
          setMs(0);
          return;
        }
        setTakes((t) => [...t, { id: crypto.randomUUID(), blob, ms: length, url: URL.createObjectURL(blob) }]);
      };
      r.onpause = () => setState("paused");
      r.onresume = () => setState("recording");

      const ctx = new AudioContext();
      audioCtx.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(s).connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);
      let peak = 0;
      let lastPush = 0;
      const tick = (now: number) => {
        raf.current = requestAnimationFrame(tick);
        if (r.state !== "recording") return;
        analyser.getByteTimeDomainData(buf);
        for (const v of buf) peak = Math.max(peak, Math.abs(v - 128) / 128);
        if (now - lastPush < LEVEL_EVERY) return;
        lastPush = now;
        levels.current.push(peak);
        peak = 0;
      };
      raf.current = requestAnimationFrame(tick);

      r.start(1000);
      t0.current = Date.now();
      setState("recording");

      timer.current = setInterval(() => {
        const d = elapsed();
        setMs(d);
        const recent = levels.current.slice(-Math.round(4000 / LEVEL_EVERY));
        setQuiet(d > 4000 && Math.max(...recent) < 0.05);
        if (d >= MAX_CLIP_MS) stop(); // หยุดเองกันลืม
      }, 200);
    } catch (e) {
      cleanup();
      setState("idle");
      setError(
        e instanceof Error && e.name === "NotAllowedError"
          ? "เบราว์เซอร์ยังไม่ได้รับอนุญาตให้ใช้ไมโครโฟน กดอนุญาตที่แถบที่อยู่ แล้วลองอีกครั้ง"
          : "เปิดไมโครโฟนไม่ได้ เลือกไฟล์เสียงที่อัดจากแอปอื่นแทนได้",
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanup]);

  function bank() {
    banked.current = elapsed();
    t0.current = Date.now();
    setMs(banked.current);
  }
  function stop() {
    if (!rec.current || rec.current.state === "inactive") return;
    bank();
    rec.current.stop();
  }
  function pause() {
    if (rec.current?.state !== "recording") return;
    bank();
    rec.current.pause();
  }
  function resume() {
    if (rec.current?.state !== "paused") return;
    t0.current = Date.now();
    rec.current.resume();
  }
  /** ทิ้งเสียงที่กำลังอัดอยู่ ไม่เก็บเป็นครั้งใหม่ */
  function cancel() {
    drop.current = true;
    stop();
  }
  /** ใช้ไฟล์จากแอปอัดเสียงอื่น — วัดความยาวจากไฟล์ เพราะเซิร์ฟเวอร์จำกัดความยาวต่อคลิป */
  async function addFile(f: File) {
    const url = URL.createObjectURL(f);
    const length = await new Promise<number>((ok) => {
      const a = new Audio(url);
      a.onloadedmetadata = () => ok(Number.isFinite(a.duration) ? a.duration * 1000 : 0);
      a.onerror = () => ok(0);
    });
    setError(null);
    setTakes((t) => [...t, { id: crypto.randomUUID(), blob: f, ms: length, url }]);
  }
  function removeTake(id: string) {
    setTakes((t) => t.filter((x) => (x.id === id ? (URL.revokeObjectURL(x.url), false) : true)));
  }
  function clear() {
    takes.forEach((t) => URL.revokeObjectURL(t.url));
    setTakes([]);
    setMs(0);
    levels.current = [];
  }

  return { state, ms, takes, error, quiet, levels, start, pause, resume, stop, cancel, addFile, removeTake, clear };
}

/* ─────────────────── คิวอัปโหลดใน IndexedDB ───────────────────
 * เน็ตหลุดตอนกดส่ง → เรื่องที่ท่านเล่าต้องไม่หาย
 */

const DB = "laowai";
const STORE = "pending";

export type PendingClip = {
  id: string;
  sessionId: string;
  question: string;
  durationMs: number;
  blob: Blob;
  createdAt: number;
  /** ที่มาของคำถาม เก็บไว้ตอนอัด เพราะตอนส่งคิวอาจอยู่ในหน้าของผู้เล่าคนอื่นหรือหัวข้ออื่นแล้ว */
  source?: string;
  questionId?: string;
  topic?: string;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** IndexedDB ใช้ไม่ได้ในบางโหมด (private window) → ต้องไม่ทำให้แอปพัง */
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export const queueAdd = (c: PendingClip) => tx<IDBValidKey>("readwrite", (s) => s.put(c));
export const queueAll = () => tx<PendingClip[]>("readonly", (s) => s.getAll());
export const queueRemove = (id: string) => tx<undefined>("readwrite", (s) => s.delete(id));
