/**
 * ฟังก์ชันคำนวณของหน้าแอดมิน — ไม่แตะฐานข้อมูล ไม่แตะ request
 *
 * แยกจาก lib/store.ts เพราะใช้ได้ทั้งสองโหมดเหมือนกัน และย้ายไป D1 ได้โดยไม่ต้องแก้
 * ทุกฟังก์ชันรับข้อมูลที่ "ตัดเนื้อหาออกแล้ว" (AdminSnapshot) เท่านั้น
 */

import { TimeoutError } from "./env";
import type { Region } from "./types";
import type { AdminSnapshot } from "./store";

/**
 * ระยะการแก้ (Levenshtein) เป็นจำนวนตัวอักษร
 * ใช้วัดว่าครอบครัวแก้ย่อหน้าที่ AI เขียนมากแค่ไหน โดยไม่ต้องเก็บข้อความ
 * ponytail: O(n·m) ย่อหน้ายาว 2,000 ตัวอักษรยังเร็วพอ ถ้ายาวกว่านั้นตัดเหลือ 4,000
 */
export function editDistance(a: string, b: string): number {
  a = a.slice(0, 4000);
  b = b.slice(0, 4000);
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = cur;
  }
  return prev[b.length];
}

/** รหัสความผิดพลาดแบบสั้น เก็บลง events แทนข้อความ error (ซึ่งอาจมีเนื้อหาของผู้ใช้ปนมา) */
export function errorCode(e: unknown): string {
  if (e instanceof TimeoutError) return "timeout";
  const s = e instanceof Error ? e.message : String(e);
  if (/หนาแน่น|429|503|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/i.test(s)) return "ai_busy";
  if (/JSON|Unexpected token/i.test(s)) return "bad_ai_json";
  if (/อัปโหลดเสียง/.test(s)) return "upload_failed";
  return "error";
}

/* ───────────── ช่วงเวลา · ภาค · สัปดาห์ ───────────── */


export type Range = "7" | "30" | "90" | "all";
export const RANGES: { id: Range; label: string }[] = [
  { id: "7", label: "7 วัน" },
  { id: "30", label: "30 วัน" },
  { id: "90", label: "90 วัน" },
  { id: "all", label: "ทั้งหมด" },
];
export const parseRange = (v: unknown): Range =>
  RANGES.some((r) => r.id === v) ? (v as Range) : "30";
export const sinceOf = (r: Range): string | null =>
  r === "all" ? null : new Date(Date.now() - Number(r) * 86_400_000).toISOString();

export const REGIONS: Region[] = ["central", "north", "northeast", "south"];
export const REGION_LABEL: Record<Region, string> = {
  central: "ภาคกลาง",
  north: "ภาคเหนือ",
  northeast: "ภาคอีสาน",
  south: "ภาคใต้",
};
export const parseRegion = (v: unknown): Region | null =>
  REGIONS.includes(v as Region) ? (v as Region) : null;

/** วันจันทร์ของสัปดาห์ตามเวลาไทย (YYYY-MM-DD) — ให้ "สัปดาห์" ตรงกับที่ทีมเข้าใจ */
export function weekOf(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 7 * 3_600_000);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

/**
 * รายการสัปดาห์ที่จะวาดกราฟ — นับจากต้นช่วงที่เลือก (หรือข้อมูลแรกสุด) ถึงสัปดาห์นี้
 * จำกัดไว้ 26 สัปดาห์ เพราะแท่งเล็กกว่านั้นอ่านไม่ออกบนมือถือ
 */
export function weekList(since: string | null, dates: string[]): string[] {
  const first = since ?? dates.reduce((m, d) => (d && d < m ? d : m), new Date().toISOString());
  const out: string[] = [];
  const now = weekOf(new Date().toISOString());
  for (let w = weekOf(first); w <= now; ) {
    out.push(w);
    const d = new Date(w + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + 7);
    w = d.toISOString().slice(0, 10);
  }
  return out.slice(-26);
}

/** แบ่งข้อมูลเป็นรายสัปดาห์ แล้วคำนวณค่าของแต่ละสัปดาห์ (null = สัปดาห์นั้นไม่มีข้อมูลพอ) */
export function weekly<T>(
  items: T[],
  dateOf: (t: T) => string,
  value: (inWeek: T[]) => number | null,
  weeks: string[]
): { week: string; value: number | null }[] {
  const by = new Map<string, T[]>();
  for (const it of items) {
    const k = weekOf(dateOf(it));
    by.set(k, [...(by.get(k) ?? []), it]);
  }
  return weeks.map((w) => ({ week: w, value: value(by.get(w) ?? []) }));
}

export const ratio = (n: number, d: number): number | null => (d > 0 ? n / d : null);

export function percentile(xs: number[], p: number): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}

export const fmtNum = (n: number | null | undefined, digits = 0): string =>
  n === null || n === undefined || Number.isNaN(n)
    ? "—"
    : n.toLocaleString("th-TH", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
export const fmtPct = (x: number | null): string => (x === null ? "—" : `${Math.round(x * 100)}%`);
export const fmtDate = (iso: string): string =>
  iso
    ? new Date(iso).toLocaleString("th-TH", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Bangkok",
      })
    : "—";
export const fmtWeek = (w: string): string =>
  new Date(w + "T00:00:00Z").toLocaleDateString("th-TH", { day: "numeric", month: "short" });

/** ตัวเลขใน meta ของ event (เก็บเป็น jsonb จึงอาจเป็น null หรือสตริง) */
export const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

/* ───────────── หน้า ภาพรวม ───────────── */


type RegionKey = Region | "unknown";
export type RegionRow = {
  region: RegionKey;
  sessions: number;
  clips: number;
  audioMinutes: number;
  chapters: number;
  approved: number;
  corrections: number;
};

/** ตัวเลขรวมแยกภาค — session นับตามวันที่เริ่มในช่วงที่เลือก ที่เหลือนับตามวันที่ของตัวมันเอง */
export function totalsByRegion(s: AdminSnapshot, since: string | null): RegionRow[] {
  const regionOf = new Map(s.sessions.map((x) => [x.id, x.region]));
  const rows = new Map<RegionKey, RegionRow>();
  const row = (r: Region | null | undefined) => {
    const k: RegionKey = r ?? "unknown";
    if (!rows.has(k)) {
      rows.set(k, { region: k, sessions: 0, clips: 0, audioMinutes: 0, chapters: 0, approved: 0, corrections: 0 });
    }
    return rows.get(k)!;
  };
  for (const r of REGIONS) row(r);
  for (const x of s.sessions) if (!since || x.createdAt >= since) row(x.region).sessions++;
  for (const c of s.clips) {
    const r = row(regionOf.get(c.sessionId));
    r.clips++;
    r.audioMinutes += c.durationMs / 60_000;
  }
  for (const c of s.chapters) {
    const r = row(regionOf.get(c.sessionId));
    r.chapters++;
    if (c.approved) r.approved++;
  }
  for (const c of s.corrections) row(c.region).corrections++;
  return [...rows.values()];
}

export type FunnelStep = { key: string; label: string; count: number; rate: number | null };

/**
 * เส้นทางของครอบครัว นับเป็น "จำนวนผู้เล่า" ที่ไปถึงแต่ละขั้น (กลุ่มที่เริ่มในช่วงที่เลือก)
 *
 * นับจากตารางจริงเป็นหลัก (session/คลิป/บท) เพราะข้อมูลก่อนมีระบบ events ก็ยังนับได้
 * ขั้นสุดท้าย "เปิดอ่าน" มีแค่ใน events จึงนับได้ตั้งแต่วันที่เปิดใช้ v3 เท่านั้น
 */
export function funnel(s: AdminSnapshot, since: string | null): FunnelStep[] {
  const cohort = s.sessions.filter((x) => !since || x.createdAt >= since);
  const ids = new Set(cohort.map((x) => x.id));
  const withClip = new Set(s.clips.map((c) => c.sessionId));
  const withChapter = new Set(s.chapters.map((c) => c.sessionId));
  const approved = new Set(s.chapters.filter((c) => c.approved).map((c) => c.sessionId));
  const opened = new Set(
    s.events.filter((e) => e.type === "book_opened" || e.type === "qr_opened").map((e) => e.sessionId)
  );
  const counts = [
    { key: "started", label: "เริ่มกรอกข้อมูลผู้เล่า", count: cohort.length },
    { key: "consent", label: "อัดเสียงยินยอมแล้ว", count: cohort.filter((x) => x.hasVoiceConsent).length },
    { key: "clip", label: "อัดเรื่องแรกแล้ว", count: [...ids].filter((id) => withClip.has(id)).length },
    { key: "composed", label: "เรียบเรียงเป็นบทแล้ว", count: [...ids].filter((id) => withChapter.has(id)).length },
    { key: "approved", label: "ครอบครัวยืนยันบทแล้ว", count: [...ids].filter((id) => approved.has(id)).length },
    { key: "opened", label: "มีคนเปิดอ่านหนังสือ", count: [...ids].filter((id) => opened.has(id)).length },
  ];
  return counts.map((c, i) => ({ ...c, rate: i === 0 ? null : ratio(c.count, counts[i - 1].count) }));
}

/** ขั้นที่หลุดมากที่สุด (อัตราผ่านต่ำสุด) — ตรงนี้คือที่ควรแก้ UX ก่อน */
export function biggestDrop(steps: FunnelStep[]): string | null {
  let worst: FunnelStep | null = null;
  for (const st of steps.slice(1)) {
    if (st.rate === null) continue;
    if (!worst || st.rate < (worst.rate ?? 1)) worst = st;
  }
  return worst && (worst.rate ?? 1) < 1 ? worst.key : null;
}
