/**
 * ที่เก็บข้อมูล — มี 2 โหมดอัตโนมัติ
 *
 *   มี Supabase  → เก็บจริงในฐานข้อมูล + Storage
 *   ไม่มี        → เก็บใน memory (หายเมื่อ restart) แต่ flow ทั้งหมดยังวิ่งครบ
 *
 * ทำแบบนี้เพื่อให้ไม่มีใครถูก block: ศิลปรันเว็บได้ตั้งแต่นาทีแรก
 * และถ้าวันแข่ง Supabase ล่ม เราสลับกลับมาโหมด memory ได้ทันทีโดยไม่ต้องแก้โค้ด
 */

import { after } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { buildBook, isCover } from "./book";
import type { Design } from "./design";
import type {
  TeamMember,
  AdminRole,
  AdminInvite,
  Profile,
  AdminAccessLog,
  AppEvent,
  BankQuestion,
  Chapter,
  Clip,
  ConsentRecord,
  Correction,
  CorrectionStatus,
  DeletionLog,
  EventType,
  Feedback,
  ParagraphEdit,
  Photo,
  Region,
  Session,
  Topic,
} from "./types";
import {
  AUDIO_BUCKET,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  hasSupabase,
} from "./env";
import { currentUser, supabaseServer } from "./supabase/server";
import { supabaseAdmin } from "./supabase/admin";
import type { Admin } from "./admin";
import type { ImageBytes } from "./image";
import { nameHider } from "./analytics";
import questionsJson from "@/data/questions.json";

/**
 * client ที่ผูกกับ cookie ของผู้ใช้ที่กำลังเรียกเข้ามา
 * ทำให้ RLS ที่อิง auth.uid() ทำงานได้จริง แทนที่จะวิ่งด้วย anon แบบไร้ตัวตน
 */
const sb = supabaseServer;

/** id ของผู้ใช้ที่ล็อกอินอยู่ — null ได้ เพราะเรายอมให้ลองใช้โดยไม่ล็อกอิน */
export async function currentUserId(): Promise<string | null> {
  return (await currentUser())?.id ?? null;
}

/**
 * client สำหรับตารางของครอบครัว (sessions clips chapters corrections)
 *
 * ตั้งแต่ SQL v9 ตารางพวกนี้ปิดสนิทจาก anon key (key ที่อยู่ในหน้าเว็บ ใครก็เปิดดูได้)
 * ทุกการอ่าน/เขียนจึงทำบนเซิร์ฟเวอร์ด้วย service role และตรวจความเป็นเจ้าของในไฟล์นี้แทน RLS
 * ยังไม่ได้ตั้ง service key → ถอยไปใช้ client ของผู้ใช้ (ใช้ได้จนกว่าจะรัน v9)
 */
async function fam(): Promise<SupabaseClient | null> {
  if (!hasSupabase()) return null;
  return supabaseAdmin() ?? (await sb());
}

/** ใช้ข้อมูลแถวนี้ได้ไหม: เป็นของคนที่ล็อกอินอยู่ หรือเป็น session ทดลองที่ยังไม่มีเจ้าของ (ลิงก์ = กุญแจ) */
async function canUse(ownerId: string | null | undefined): Promise<boolean> {
  return !ownerId || ownerId === (await currentUserId());
}

/* ── in-memory fallback (ใช้ globalThis เพื่อให้รอด hot reload ของ dev server) ── */
type Mem = {
  sessions: (Session & { userId?: string | null })[];
  consents: ConsentRecord[];
  clips: Clip[];
  chapters: Chapter[];
  photos: Photo[];
  /** เล่มที่จัดเอง — key = รหัสผู้เล่า */
  designs: Record<string, { design: Design | null; rev: number }>;
  corrections: Correction[];
  events: AppEvent[];
  paragraphEdits: ParagraphEdit[];
  deletionLog: DeletionLog[];
  feedback: Feedback[];
  accessLog: AdminAccessLog[];
  team: TeamMember[];
  invites: (AdminInvite & { tokenHash: string; usedBy?: string })[];
  contactUrl: string;
  /** ชื่อ/รูปที่ตั้งเองในโหมด memory — key = อีเมล */
  profiles: Record<string, { name?: string; avatar?: string; speaker?: string }>;
  /** null = ยังไม่เคยแก้ → อ่านจาก data/questions.json */
  bank: BankQuestion[] | null;
};
const g = globalThis as unknown as { __laowai?: Mem };
const mem: Mem = (g.__laowai ??= {} as Mem);
// เติมทีละช่องแทนการสร้างใหม่ เพราะ dev server ที่รันอยู่อาจมี object รุ่นเก่าที่ยังไม่มีช่องใหม่
mem.sessions ??= [];
mem.consents ??= [];
mem.clips ??= [];
mem.chapters ??= [];
mem.photos ??= [];
mem.designs ??= {};
mem.corrections ??= [];
mem.events ??= [];
mem.paragraphEdits ??= [];
mem.deletionLog ??= [];
mem.feedback ??= [];
mem.accessLog ??= [];
mem.team ??= [];
mem.invites ??= [];
mem.contactUrl ??= "";
mem.profiles ??= {};
mem.bank ??= null;

const rid = () => Math.random().toString(36).slice(2, 10);
/** กุญแจของลิงก์หนังสือ — ต้องสุ่มแบบเข้ารหัส Math.random เดาลำดับถัดไปได้ */
export const newToken = () => crypto.randomUUID().replace(/-/g, "");

/* ── เสียง ── */

/**
 * อัปโหลดไฟล์เสียงแล้วคืนชื่อไฟล์ในถัง — ไม่ใช่ลิงก์ ถังนี้ปิด เปิดฟังได้ทาง openAudio() เท่านั้น
 * ไม่มี Supabase → คืน data URL (ใหญ่แต่ใช้ได้ สำหรับ dev เท่านั้น)
 */
export async function putAudio(file: Blob, name: string): Promise<string> {
  const client = await sb();
  if (!client) {
    const b64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    return `data:${file.type || "audio/webm"};base64,${b64}`;
  }
  const ext =
    name
      .split(".")
      .pop()
      ?.replace(/[^a-z0-9]/gi, "")
      .slice(0, 5) || "webm";
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await (supabaseAdmin() ?? client).storage
    .from(AUDIO_BUCKET)
    .upload(path, file, {
      contentType: file.type || "audio/webm",
      upsert: false,
    });
  if (error) throw new Error(`อัปโหลดเสียงไม่สำเร็จ: ${error.message}`);
  return path;
}

/** ชื่อไฟล์ในถังเสียง — แถวเก่าเก็บ URL สาธารณะเต็ม แถวใหม่เก็บแค่ชื่อไฟล์ · null = ไม่ใช่ไฟล์ในถัง (เช่น data URL) */
function audioPath(stored: string | null | undefined): string | null {
  const p = decodeURIComponent((stored ?? "").split(`/object/public/${AUDIO_BUCKET}/`).pop()!.split("?")[0]);
  return !p || p.startsWith("/") || p.includes(":") ? null : p;
}

/**
 * คลิปที่ส่งออกไปหน้าเว็บ: เปลี่ยนที่อยู่ไฟล์เป็น /api/audio/<คลิป> ซึ่งตรวจสิทธิ์ใหม่ทุกครั้งที่ขอ
 * ไม่ส่งลิงก์อายุสั้นของ Supabase ไปตรง ๆ เพราะเปิดหนังสือค้างไว้นานกว่าอายุลิงก์แล้วจะกดฟังไม่ได้
 * token = มาจากหนังสือที่แชร์ ยกเลิกลิงก์เมื่อไรเสียงหยุดด้วย
 */
const playable = (c: Clip, token?: string): Clip => ({ ...c, audioUrl: `/api/audio/${c.id}${token ? `?t=${token}` : ""}` });

/**
 * เปิดไฟล์เสียงของคลิป (หรือเสียงยินยอมแบบเก่า ซึ่งใช้รหัสผู้เล่า) — null = คนนี้ไม่มีสิทธิ์ฟัง หรือไม่มีไฟล์
 *
 * เจ้าของฟังได้ทุกคลิปของตัวเอง · คนที่ถือลิงก์หนังสือฟังได้เฉพาะเรื่องที่เล่มนั้นแสดงอยู่ตอนนี้
 * range ส่งต่อให้ที่เก็บไฟล์ เพราะ iPhone ไม่ยอมเล่นถ้าขอทีละช่วงไม่ได้
 */
export async function openAudio(id: string, token: string | null, range: string | null): Promise<Response | null> {
  const client = await fam();
  let owner: string | null;
  let file: string | null;
  if (!client) {
    const c = mem.clips.find((c) => c.id === id);
    const s = mem.sessions.find((s) => s.id === (c?.sessionId ?? id));
    owner = s?.userId ?? null;
    file = c?.audioUrl ?? s?.consentAudioUrl ?? null;
  } else {
    if (!UUID.test(id)) return null;
    const { data: c } = await client.from("clips").select("session_id, audio_url").eq("id", id).maybeSingle();
    const { data: s } = await client.from("sessions").select("user_id, consent_audio_url").eq("id", c?.session_id ?? id).maybeSingle();
    owner = (s?.user_id as string | null) ?? null;
    file = (c?.audio_url ?? s?.consent_audio_url ?? null) as string | null;
  }
  if (!file) return null;
  // session ทดลองที่ไม่มีเจ้าของ: ลิงก์ = กุญแจ (เหมือน canUse) แต่คนที่มากับ token ต้องผ่านกติกาของ token เสมอ
  const mine = owner ? owner === (await currentUserId()) : !token;
  if (!mine) {
    const book = token && (await getSharedBook(token, { pics: false }));
    // buildBook ตัดเรื่องที่ครอบครัวเอาออกจากเล่มแล้วให้ด้วย เสียงจึงใช้กติกาเดียวกับหน้าหนังสือเสมอ
    if (!book || !buildBook(book, []).chapters.some((c) => c.stories.some((s) => s.clipId === id))) return null;
  }
  if (!client) return dataAudio(file, range);
  const path = audioPath(file);
  const { data } = path ? await client.storage.from(AUDIO_BUCKET).createSignedUrl(path, 60) : { data: null };
  if (!data) return null;
  return fetch(data.signedUrl, { headers: { "accept-encoding": "identity", ...(range ? { range } : {}) }, cache: "no-store" });
}

/** โหมด memory: data URL → ไฟล์ รองรับการขอทีละช่วงแบบเดียวกับที่เก็บไฟล์จริง */
function dataAudio(url: string, range: string | null): Response {
  const [head, b64 = ""] = url.split(";base64,");
  const all = Buffer.from(b64, "base64");
  const m = /^bytes=(\d+)-(\d*)$/.exec(range ?? "");
  const from = m ? Number(m[1]) : 0;
  const to = Math.min(m?.[2] ? Number(m[2]) : Infinity, all.length - 1);
  if (m && from > to) return new Response(null, { status: 416, headers: { "content-range": `bytes */${all.length}` } });
  const body = all.subarray(from, to + 1);
  return new Response(body, {
    status: m ? 206 : 200,
    headers: {
      "content-type": head.slice("data:".length),
      "content-length": String(body.length),
      "accept-ranges": "bytes",
      ...(m ? { "content-range": `bytes ${from}-${to}/${all.length}` } : {}),
    },
  });
}

/* ── sessions ── */

export async function createSession(
  input: Pick<Session, "elderName" | "relation" | "topic"> & {
    consentAudioUrl?: string | null;
    region?: Session["region"];
    visitFrequency?: Session["visitFrequency"];
    researchConsent?: boolean;
    audioTrainingConsent?: boolean;
    consentVersion?: string;
    consentMethod?: Session["consentMethod"];
    province?: string;
    /** เอกสารที่ผู้เล่าเซ็น — ต้องมีลายเซ็นหรือรูปอย่างน้อยหนึ่งอย่าง (ตรวจแล้วใน /api/session) */
    consent: { document: string; signature?: ImageBytes; photo?: ImageBytes };
  },
): Promise<Session> {
  const row: Session = {
    id: rid(),
    elderName: input.elderName,
    relation: input.relation,
    topic: input.topic,
    consentAudioUrl: input.consentAudioUrl ?? null,
    createdAt: new Date().toISOString(),
    region: input.region,
    visitFrequency: input.visitFrequency,
    researchConsent: input.researchConsent === true,
    audioTrainingConsent: input.audioTrainingConsent === true,
    consentVersion: input.consentVersion,
    consentMethod: input.consentMethod,
    consentText: input.consent.document,
    province: input.province,
    bookToken: newToken(),
  };
  const client = await fam();
  const [signature, photo] = await Promise.all([
    putImage(CONSENT_BUCKET, input.consent.signature),
    putImage(CONSENT_BUCKET, input.consent.photo),
  ]);
  if (!client) {
    mem.sessions.push({ ...row, userId: await currentUserId() });
    mem.consents.push({
      sessionId: row.id,
      signerName: row.elderName,
      version: row.consentVersion ?? "",
      document: input.consent.document,
      signatureUrl: signature,
      photoUrl: photo,
      createdAt: row.createdAt,
    });
    return row;
  }
  const { data, error } = await client
    .from("sessions")
    .insert({
      elder_name: row.elderName,
      relation: row.relation,
      topic: row.topic,
      consent_audio_url: row.consentAudioUrl,
      region: row.region ?? null,
      visit_frequency: row.visitFrequency ?? null,
      research_consent: row.researchConsent,
      audio_training_consent: row.audioTrainingConsent,
      consent_version: row.consentVersion ?? null,
      consent_method: row.consentMethod ?? null,
      consent_text: row.consentText ?? null,
      province: row.province ?? null,
      // ผูกกับบัญชีที่ล็อกอินอยู่ ถ้าไม่ล็อกอินจะเป็น null (โหมดลองใช้)
      user_id: await currentUserId(),
    })
    .select()
    .single();
  if (error) {
    await removeImages(CONSENT_BUCKET, [signature, photo]);
    throw new Error(error.message);
  }
  const rec = await client.from("consent_records").insert({
    session_id: data.id,
    signer_name: row.elderName,
    version: row.consentVersion ?? "",
    document: input.consent.document,
    signature_path: signature,
    photo_path: photo,
  });
  if (rec.error) {
    // เก็บหลักฐานไม่สำเร็จ = ยังไม่ได้รับความยินยอม ห้ามปล่อยให้เริ่มอัด
    await removeImages(CONSENT_BUCKET, [signature, photo]);
    await client.from("sessions").delete().eq("id", data.id);
    throw new Error(`เก็บเอกสารยินยอมไม่สำเร็จ: ${rec.error.message} (รัน SQL ส่วน v10 แล้วหรือยัง)`);
  }
  return { ...row, id: data.id, createdAt: data.created_at, bookToken: data.book_token };
}

/* ── เอกสารยินยอม ── */

const CONSENT_BUCKET = "consent";

/** เก็บรูปในถังปิด คืน path (โหมด memory คืน data URL) */
async function putImage(bucket: string, img?: ImageBytes): Promise<string | null> {
  if (!img) return null;
  if (!hasSupabase()) return `data:${img.type};base64,${Buffer.from(img.bytes).toString("base64")}`;
  const svc = supabaseAdmin();
  if (!svc) throw new Error("เซิร์ฟเวอร์ยังไม่ได้ตั้ง SUPABASE_SERVICE_ROLE_KEY จึงเก็บรูปไม่ได้");
  const path = `${crypto.randomUUID()}.${img.type.split("/")[1]}`;
  const { error } = await svc.storage.from(bucket).upload(path, img.bytes, { contentType: img.type, upsert: false });
  if (error) throw new Error(`เก็บรูปไม่สำเร็จ: ${error.message} (รัน supabase/schema.sql ล่าสุดแล้วหรือยัง)`);
  return path;
}

async function removeImages(bucket: string, paths: (string | null)[]): Promise<string | null> {
  const list = paths.filter((p): p is string => Boolean(p));
  const svc = supabaseAdmin();
  if (!svc || list.length === 0) return null;
  const { error } = await svc.storage.from(bucket).remove(list);
  return error?.message ?? null;
}

/** เอกสารฉบับล่าสุดของผู้เล่าคนนี้ — เฉพาะเจ้าของ · null = ผู้เล่าที่เพิ่มก่อนมีระบบเซ็น */
export async function getConsent(sessionId: string): Promise<ConsentRecord | null> {
  if (!(await getSession(sessionId))) return null;
  const client = await fam();
  if (!client) return mem.consents.findLast((c) => c.sessionId === sessionId) ?? null;
  const { data } = await client
    .from("consent_records")
    .select()
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const link = async (path: string | null) =>
    path ? ((await client.storage.from(CONSENT_BUCKET).createSignedUrl(path, 600)).data?.signedUrl ?? null) : null;
  return {
    sessionId,
    signerName: data.signer_name,
    version: data.version,
    document: data.document,
    signatureUrl: await link(data.signature_path),
    photoUrl: await link(data.photo_path),
    createdAt: data.created_at,
  };
}

/** ยกเลิกความยินยอมเพิ่มเติม (วิจัย / ฝึก AI) — ปิดได้อย่างเดียว จะเปิดต้องเซ็นใหม่ */
export async function withdrawExtraConsent(
  sessionId: string,
  key: "researchConsent" | "audioTrainingConsent",
): Promise<boolean> {
  if (!(await getSession(sessionId))) return false;
  const client = await fam();
  if (!client) mem.sessions.find((s) => s.id === sessionId)![key] = false;
  else {
    const column = key === "researchConsent" ? "research_consent" : "audio_training_consent";
    const { error } = await client.from("sessions").update({ [column]: false }).eq("id", sessionId);
    if (error) throw new Error(error.message);
  }
  // ข้อความก่อน/หลังแก้เก็บไว้ได้เพราะท่านยอมให้วิจัย เลิกยอมแล้วต้องไม่เหลือ
  if (key === "researchConsent") for (const ch of await listChaptersOfSession(sessionId)) await blankEdits(ch.id);
  return true;
}

/** รายการ session ทั้งหมดของผู้ใช้ที่ล็อกอินอยู่ — ใช้ในหน้า /library */
export async function listSessionsOfUser(userId: string): Promise<Session[]> {
  if (userId !== (await currentUserId())) return [];
  const client = await fam();
  if (!client) {
    return mem.sessions
      .filter((s) => s.userId === userId)
      .map(({ userId: _u, ...s }) => s) // eslint-disable-line @typescript-eslint/no-unused-vars
      .reverse();
  }
  const { data } = await client
    .from("sessions")
    .select()
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return (data ?? []).map(toSession);
}

const toSession = (d: Record<string, unknown>): Session => ({
  id: d.id as string,
  elderName: d.elder_name as string,
  relation: d.relation as string,
  topic: d.topic as string,
  // เสียงยินยอมแบบเก่าอยู่ในถังเดียวกัน เปิดฟังทาง openAudio() ด้วยรหัสผู้เล่า
  consentAudioUrl: d.consent_audio_url ? `/api/audio/${d.id}` : null,
  createdAt: d.created_at as string,
  region: (d.region as Region | null) ?? undefined,
  visitFrequency:
    (d.visit_frequency as Session["visitFrequency"] | null) ?? undefined,
  researchConsent: d.research_consent === true,
  audioTrainingConsent: d.audio_training_consent === true,
  consentVersion: (d.consent_version as string | null) ?? undefined,
  consentMethod:
    (d.consent_method as Session["consentMethod"] | null) ?? undefined,
  consentText: (d.consent_text as string | null) ?? undefined,
  province: (d.province as string | null) ?? undefined,
  bookToken: (d.book_token as string | null) ?? undefined,
  bookTitle: (d.book_title as string | null) ?? undefined,
  bookNote: (d.book_note as string | null) ?? undefined,
  bookBy: (d.book_by as string | null) ?? undefined,
});

/** บททั้งหมดของผู้ใช้ พร้อม token สำหรับเปิดหนังสือ */
export async function listChaptersOfUser(userId: string): Promise<Chapter[]> {
  if (userId !== (await currentUserId())) return [];
  const client = await fam();
  if (!client) {
    const mine = new Set(
      mem.sessions.filter((s) => s.userId === userId).map((s) => s.id),
    );
    return mem.chapters.filter((c) => mine.has(c.sessionId)).reverse();
  }
  const { data } = await client
    .from("chapters")
    .select()
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return (data ?? []).map(toChapter);
}

/** session ที่คนนี้มีสิทธิ์ใช้ — ของคนอื่นคืน null เหมือนไม่มีอยู่ (ไม่บอกว่ามีแต่ห้ามเข้า) */
export async function getSession(id: string): Promise<Session | null> {
  const client = await fam();
  if (!client) {
    const s = mem.sessions.find((s) => s.id === id);
    if (!s || !(await canUse(s.userId))) return null;
    const { userId: _u, ...rest } = s; // eslint-disable-line @typescript-eslint/no-unused-vars
    return rest;
  }
  if (!UUID.test(id)) return null;
  const { data } = await client
    .from("sessions")
    .select()
    .eq("id", id)
    .maybeSingle();
  if (!data || !(await canUse(data.user_id as string | null))) return null;
  return toSession(data);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** ผู้เล่าของคลิปนี้ — null = ไม่มีคลิป หรือเป็นของคนอื่น */
async function sessionOfClip(clipId: string): Promise<Session | null> {
  const client = await fam();
  if (!client) {
    const c = mem.clips.find((c) => c.id === clipId);
    return c ? getSession(c.sessionId) : null;
  }
  if (!UUID.test(clipId)) return null;
  const { data } = await client
    .from("clips")
    .select("session_id")
    .eq("id", clipId)
    .maybeSingle();
  return data ? getSession(data.session_id as string) : null;
}

/* ── corrections (Dialect Correction Flywheel) ──
 * ⚠️ ค่าตั้งต้นเก็บเฉพาะคู่ข้อความ + ภาค
 * clipId/spanStartMs จะถูกเก็บต่อเมื่อครอบครัวติ๊กยินยอมแยกต่างหาก
 */

export async function saveCorrection(input: {
  asrText: string;
  humanText: string;
  region?: Session["region"];
  /** ส่งมาเฉพาะเมื่อ opt-in */
  clipId?: string | null;
  spanStartMs?: number | null;
}): Promise<Correction> {
  const row: Correction = {
    id: rid(),
    asrText: input.asrText,
    humanText: input.humanText,
    region: input.region,
    clipId: input.clipId ?? null,
    spanStartMs: input.spanStartMs ?? null,
    createdAt: new Date().toISOString(),
    status: "pending",
  };
  if (row.clipId) {
    // ผูกคลิปได้เฉพาะคลิปของตัวเอง ไม่งั้นใครก็แปะคู่คำถิ่นไว้กับเสียงของบ้านอื่นได้
    const s = await sessionOfClip(row.clipId);
    if (!s) throw new Error("ไม่พบคลิปนี้");
    // เจ้าของเสียงคือผู้เล่า: ท่านไม่ได้เซ็นยอมให้ใช้เสียงฝึก AI หลานติ๊กแทนก็ผูกไม่ได้
    if (!s.audioTrainingConsent) row.clipId = row.spanStartMs = null;
  }
  const client = await fam();
  if (!client) {
    mem.corrections.push(row);
    return row;
  }
  const { data, error } = await client
    .from("corrections")
    .insert({
      asr_text: row.asrText,
      human_text: row.humanText,
      region: row.region ?? null,
      clip_id: row.clipId,
      span_start_ms: row.spanStartMs,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return { ...row, id: data.id, createdAt: data.created_at };
}

/** จำนวนคู่ข้อมูลใน dataset — ตัวเลขนี้เอาไปโชว์บนเวทีได้ว่า flywheel เริ่มหมุนแล้ว */
export async function countCorrections(): Promise<number> {
  const client = await fam();
  if (!client) return mem.corrections.length;
  const { count } = await client
    .from("corrections")
    .select("id", { count: "exact", head: true });
  return count ?? 0;
}

/** ปุ่มลืมต้องลืมจริง — ในโหมด Supabase มี on delete cascade ให้แล้ว */
export async function deleteCorrectionsOfClip(clipId: string): Promise<number> {
  if (!(await sessionOfClip(clipId))) return 0;
  const client = await fam();
  if (!client) {
    const before = mem.corrections.length;
    mem.corrections = mem.corrections.filter((c) => c.clipId !== clipId);
    return before - mem.corrections.length;
  }
  const { data } = await client
    .from("corrections")
    .delete()
    .eq("clip_id", clipId)
    .select("id");
  return data?.length ?? 0;
}

/* ── clips ── */

export async function saveClip(
  clip: Omit<Clip, "id" | "createdAt">,
): Promise<Clip> {
  const row: Clip = { ...clip, id: rid(), createdAt: new Date().toISOString() };
  if (!(await getSession(clip.sessionId))) throw new Error("ไม่พบ session นี้");
  const client = await fam();
  if (!client) {
    mem.clips.push(row);
    return playable(row);
  }
  const { data, error } = await client
    .from("clips")
    .insert({
      session_id: clip.sessionId,
      question: clip.question,
      audio_url: clip.audioUrl,
      duration_ms: clip.durationMs,
      transcript: clip.transcript,
      claims: clip.claims,
      next_questions: clip.nextQuestions,
      topic: clip.topic ?? null,
    })
    .select()
    .single();
  if (error) {
    // แถวไม่ถูกบันทึก = ไม่เหลืออะไรชี้ไปที่ไฟล์นี้ "ลบทั้งหมด" จะหาไม่เจอ ต้องลบตอนนี้
    await removeAudio(client, [clip.audioUrl]);
    throw new Error(error.message);
  }
  return playable({ ...row, id: data.id, createdAt: data.created_at });
}

/** ⚠️ audioUrl จากตรงนี้เป็นที่อยู่ไฟล์ดิบ ต้องผ่าน playable() ก่อนส่งออกไปหน้าเว็บ */
const toClip = (d: Record<string, unknown>): Clip => ({
  id: d.id as string,
  sessionId: d.session_id as string,
  question: d.question as string,
  audioUrl: d.audio_url as string,
  durationMs: (d.duration_ms as number) ?? 0,
  transcript: (d.transcript as string) ?? "",
  claims: (d.claims as Clip["claims"]) ?? [],
  nextQuestions: (d.next_questions as string[]) ?? [],
  createdAt: d.created_at as string,
  topic: (d.topic as string | null) ?? undefined,
});

export async function listClips(sessionId: string): Promise<Clip[]> {
  if (!(await getSession(sessionId))) return [];
  const client = await fam();
  if (!client) return mem.clips.filter((c) => c.sessionId === sessionId).map((c) => playable(c));
  const { data } = await client
    .from("clips")
    .select()
    .eq("session_id", sessionId)
    .order("created_at");
  return (data ?? []).map((d) => playable(toClip(d)));
}

/**
 * ดึงคลิปของหลาย session ในคำสั่งเดียว
 *
 * ของเดิมหน้าคลังเรียก listClips ทีละ session ผ่าน Promise.all
 * ซึ่งเป็น N+1 ครอบครัวที่มีผู้เล่า 5 คนก็ยิง 5 query
 * ทั้งที่ถามรวดเดียวได้ และหน้านั้นเป็นหน้าที่ว่างนานที่สุดในแอปอยู่แล้ว
 */
export async function listClipsOfSessions(
  sessionIds: string[],
): Promise<Clip[]> {
  if (sessionIds.length === 0) return [];
  // เหลือเฉพาะ session ของคนที่ล็อกอินอยู่ — คนเรียกส่ง id อะไรมาก็ได้ แต่ต้องไม่ได้คลิปของบ้านอื่น
  const uid = await currentUserId();
  if (!uid) return [];
  const mine = new Set((await listSessionsOfUser(uid)).map((s) => s.id));
  sessionIds = sessionIds.filter((id) => mine.has(id));
  if (sessionIds.length === 0) return [];
  const client = await fam();
  if (!client) return mem.clips.filter((c) => sessionIds.includes(c.sessionId)).map((c) => playable(c));
  const { data } = await client
    .from("clips")
    .select()
    .in("session_id", sessionIds)
    .order("created_at");
  return (data ?? []).map((d) => playable(toClip(d)));
}

export async function deleteClip(clipId: string): Promise<void> {
  if (!(await sessionOfClip(clipId))) return;
  const client = await fam();
  if (!client) {
    const i = mem.clips.findIndex((c) => c.id === clipId);
    if (i >= 0) mem.clips.splice(i, 1);
    mem.photos = mem.photos.filter((p) => p.clipId !== clipId);
    return;
  }
  // อ่านชื่อไฟล์รูปก่อน แถวหายไปพร้อมคลิป (on delete cascade)
  const { data: pics } = await client.from("photos").select("path").eq("clip_id", clipId);
  // ไฟล์ก่อนแถว: ลบแถวก่อนแล้วไฟล์ลบไม่ได้ เสียงจะค้างอยู่โดยไม่มีอะไรบอกว่าเป็นของใคร
  const { data } = await client.from("clips").select("audio_url").eq("id", clipId).maybeSingle();
  const err = await removeAudio(client, [data?.audio_url as string | null]);
  if (err) throw new Error(`ลบไฟล์เสียงไม่สำเร็จ: ${err}`);
  const { error } = await client.from("clips").delete().eq("id", clipId);
  if (error) throw new Error(error.message);
  const errPic = await removeImages(PHOTO_BUCKET, (pics ?? []).map((p) => p.path as string));
  if (errPic) console.error("ลบรูปไม่สำเร็จ", errPic);
}

/** ลบไฟล์ในถังเสียง — คืนข้อความ error ถ้าลบไม่ได้ (ไฟล์ที่ไม่มีอยู่แล้วไม่นับเป็น error) */
async function removeAudio(
  client: SupabaseClient,
  urls: (string | null | undefined)[],
): Promise<string | null> {
  const paths = urls.map(audioPath).filter((p): p is string => p !== null);
  if (paths.length === 0) return null;
  const { error } = await client.storage.from(AUDIO_BUCKET).remove(paths);
  return error?.message ?? null;
}

/* ── chapters ── */

export async function saveChapter(
  ch: Omit<Chapter, "id" | "shareToken"> & { shareToken?: string },
): Promise<Chapter> {
  const row: Chapter = {
    ...ch,
    id: rid(),
    shareToken: ch.shareToken ?? newToken(),
  };
  if (!(await getSession(ch.sessionId))) throw new Error("ไม่พบ session นี้");
  const client = await fam();
  if (!client) {
    mem.chapters.push(row);
    return row;
  }
  const { data, error } = await client
    .from("chapters")
    .insert({
      session_id: ch.sessionId,
      title: ch.title,
      paragraphs: ch.paragraphs,
      approved: ch.approved,
      quote_id: ch.quoteId ?? null,
      user_id: await currentUserId(),
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return { ...row, id: data.id, shareToken: data.share_token };
}

const toChapter = (d: Record<string, unknown>): Chapter => ({
  id: d.id as string,
  sessionId: d.session_id as string,
  title: d.title as string,
  paragraphs: (d.paragraphs as Chapter["paragraphs"]) ?? [],
  approved: Boolean(d.approved),
  shareToken: d.share_token as string,
  quoteId: (d.quote_id as string | null) ?? undefined,
});

export type SharedBook = {
  /** whole = ลิงก์ของทั้งเล่ม · false = ลิงก์รายบทที่เคยส่งไปก่อนมีเล่มรวม เห็นแค่บทนั้น */
  whole: boolean;
  session: Pick<Session, "id" | "elderName" | "relation" | "bookTitle" | "bookNote" | "bookBy"> | null;
  /** เฉพาะบทที่ครอบครัวยืนยันแล้ว */
  chapters: Chapter[];
  /** บทของลิงก์นี้ที่ยังไม่ยืนยัน */
  draft?: Chapter;
  clips: Clip[];
  photos: Photo[];
  /** เล่มที่ครอบครัวจัดเอง ลิงก์รายบทก็ต้องรู้ว่าอะไรถูกเอาออกไปแล้ว */
  design?: Design | null;
};

/**
 * หนังสือที่แชร์ด้วยลิงก์/QR — คนเปิดไม่ต้องล็อกอิน token เดาไม่ได้และเพิกถอนได้ คือกุญแจ
 * คืนเฉพาะสิ่งที่อยู่ในบทที่ยืนยันแล้ว: คลิปที่บทไม่ได้อ้างไม่ส่งออกไป
 * (ของเดิมส่งทุกคลิปของท่าน คนที่ได้ลิงก์บทเดียวจึงกดฟังเรื่องที่ยังไม่ได้ตรวจได้ด้วย)
 */
export async function getSharedBook(
  token: string,
  /** pics: false = ไม่ออกลิงก์รูป ใช้ตอนตรวจแค่ว่าเสียงอยู่ในเล่มไหม (openAudio) */
  { pics: withPics = true } = {},
): Promise<SharedBook | null> {
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(token)) return null;
  const client = await fam();
  let session: Session | null;
  let chapters: Chapter[];
  let clips: Clip[];
  let whole = false;

  if (!client) {
    const one = mem.chapters.find((c) => c.shareToken === token);
    session = mem.sessions.find((s) => (one ? s.id === one.sessionId : s.bookToken === token)) ?? null;
    if (!session) return null;
    whole = !one;
    chapters = one ? [one] : mem.chapters.filter((c) => c.sessionId === session!.id);
    clips = mem.clips.filter((c) => c.sessionId === session!.id);
  } else {
    const { data: one } = await client.from("chapters").select().eq("share_token", token).maybeSingle();
    const { data: s } = await client
      .from("sessions")
      .select()
      .eq(one ? "id" : "book_token", one ? one.session_id : token)
      .maybeSingle();
    if (!s) return null;
    whole = !one;
    session = toSession(s);
    const [ch, cl] = await Promise.all([
      one ? { data: [one] } : client.from("chapters").select().eq("session_id", session.id).eq("approved", true),
      client.from("clips").select().eq("session_id", session.id).order("created_at"),
    ]);
    chapters = (ch.data ?? []).map(toChapter);
    clips = (cl.data ?? []).map(toClip);
  }

  const done = chapters.filter((c) => c.approved);
  const used = new Set(done.flatMap((c) => c.paragraphs.flatMap((p) => p.claimIds)));
  clips = clips.filter((c) => c.claims.some((x) => used.has(x.id)));
  const inBook = new Set(clips.map((c) => c.id));
  const [pics, { design }] = done.length ? await Promise.all([withPics ? photosOf(client, session.id) : [], designOf(client, session.id)]) : [[], { design: null }];
  const photos = pics.filter((p) => (p.clipId ? inBook.has(p.clipId) : true));
  return {
    whole,
    session: {
      id: session.id,
      elderName: session.elderName,
      relation: session.relation,
      // ชื่อเล่มกับคำจากครอบครัวเขียนไว้ให้ทั้งเล่ม ไม่โผล่ในลิงก์รายบทเก่า
      ...(whole ? { bookTitle: session.bookTitle, bookNote: session.bookNote, bookBy: session.bookBy } : {}),
    },
    chapters: done,
    draft: whole ? undefined : chapters.find((c) => !c.approved),
    clips: clips.map((c) => playable(c, token)),
    photos,
    design,
  };
}

/* ── รูปครอบครัว ── */

const PHOTO_BUCKET = "photos";
/** 6 ชั่วโมง: เปิดหนังสือค้างไว้อ่านทั้งบ่ายรูปต้องไม่หาย */
const PHOTO_TTL = 6 * 3600;
/** ponytail: เพดานกันอัปจนเต็มพื้นที่ฟรี เพิ่มได้เมื่อมีบ้านที่ใช้ถึง */
export const MAX_PHOTOS = 80;

/** ⚠️ ไม่ตรวจสิทธิ์ ผู้เรียกต้องตรวจมาก่อน (getSharedBook ด้วย token · listPhotos ด้วยเจ้าของ) */
async function photosOf(client: SupabaseClient | null, sessionId: string): Promise<Photo[]> {
  if (!client) return mem.photos.filter((p) => p.sessionId === sessionId);
  const { data } = await client.from("photos").select().eq("session_id", sessionId).order("created_at");
  if (!data?.length) return [];
  const { data: links } = await client.storage.from(PHOTO_BUCKET).createSignedUrls(data.map((d) => d.path as string), PHOTO_TTL);
  return data.flatMap((d, i) => {
    const url = links?.[i]?.signedUrl;
    return url ? [toPhoto(d, url)] : [];
  });
}

const toPhoto = (d: Record<string, unknown>, url: string): Photo => ({
  id: d.id as string,
  sessionId: d.session_id as string,
  clipId: (d.clip_id as string | null) ?? null,
  claimId: (d.claim_id as string | null) ?? null,
  url,
  caption: (d.caption as string) ?? "",
  w: d.w as number,
  h: d.h as number,
  createdAt: d.created_at as string,
});

export async function listPhotos(sessionId: string): Promise<Photo[]> {
  return (await getSession(sessionId)) ? photosOf(await fam(), sessionId) : [];
}

/** รูปปกของแต่ละเล่ม ใช้ในหน้าหลัก · ⚠️ ids ต้องมาจาก listSessionsOfUser เท่านั้น */
export async function listCovers(ids: string[]): Promise<Record<string, string>> {
  const client = await fam();
  if (!client) return Object.fromEntries(mem.photos.filter((p) => isCover(p) && ids.includes(p.sessionId)).map((p) => [p.sessionId, p.url]));
  if (!ids.length) return {};
  const { data } = await client.from("photos").select("session_id, path").in("session_id", ids).is("clip_id", null).is("claim_id", null);
  if (!data?.length) return {};
  const { data: links } = await client.storage.from(PHOTO_BUCKET).createSignedUrls(data.map((d) => d.path as string), PHOTO_TTL);
  return Object.fromEntries(data.flatMap((d, i) => (links?.[i]?.signedUrl ? [[d.session_id as string, links[i].signedUrl]] : [])));
}

/** เพิ่มรูป · clipId/claimId = null คือรูปหน้าปก ซึ่งมีได้รูปเดียว รูปเก่าจึงถูกแทน · claimId "free" = รูปจากหน้าจัดเล่ม · คืนข้อความถ้าใส่ไม่ได้ */
export async function addPhoto(input: {
  sessionId: string;
  clipId: string | null;
  claimId: string | null;
  caption: string;
  w: number;
  h: number;
  image: ImageBytes;
}): Promise<Photo | string> {
  const { sessionId, clipId, claimId, caption, w, h, image } = input;
  if (!(await getSession(sessionId))) return "ไม่พบผู้เล่าคนนี้";
  // ถ้อยคำต้องอยู่ในคลิปของท่านคนนี้จริง ไม่งั้นรูปของบ้านหนึ่งไปโผล่ในเรื่องของอีกบ้านได้
  if (clipId && !(await listClips(sessionId)).some((c) => c.id === clipId && c.claims.some((x) => x.id === claimId)))
    return "ไม่พบเรื่องที่จะใส่รูป";
  const client = await fam();
  const have = await photosOf(client, sessionId);
  if (have.length >= MAX_PHOTOS) return `ใส่ได้ไม่เกิน ${MAX_PHOTOS} รูปต่อหนึ่งท่าน`;
  const path = (await putImage(PHOTO_BUCKET, image))!;
  const row = { sessionId, clipId, claimId, caption, w, h };
  let made: Photo;
  if (!client) {
    made = { ...row, id: rid(), url: path, createdAt: new Date().toISOString() };
    mem.photos.push(made);
  } else {
    const { data, error } = await client
      .from("photos")
      .insert({ session_id: sessionId, clip_id: clipId, claim_id: claimId, path, caption, w, h })
      .select()
      .single();
    if (error) {
      await removeImages(PHOTO_BUCKET, [path]);
      throw new Error(error.message);
    }
    const { data: link } = await client.storage.from(PHOTO_BUCKET).createSignedUrl(path, PHOTO_TTL);
    made = toPhoto(data, link?.signedUrl ?? "");
  }
  if (isCover(row)) for (const old of have.filter(isCover)) await deletePhoto(old.id);
  return made;
}

/** รูปนี้เป็นของผู้เล่าที่คนนี้มีสิทธิ์ไหม — คืน path ไว้ลบไฟล์ */
async function photoAllowed(id: string): Promise<{ path: string } | null> {
  const client = await fam();
  if (!client) {
    const p = mem.photos.find((p) => p.id === id);
    return p && (await getSession(p.sessionId)) ? { path: "" } : null;
  }
  if (!UUID.test(id)) return null;
  const { data } = await client.from("photos").select("session_id, path").eq("id", id).maybeSingle();
  return data && (await getSession(data.session_id as string)) ? { path: data.path as string } : null;
}

export async function captionPhoto(id: string, caption: string): Promise<boolean> {
  if (!(await photoAllowed(id))) return false;
  const client = await fam();
  if (!client) {
    mem.photos.find((p) => p.id === id)!.caption = caption;
    return true;
  }
  const { error } = await client.from("photos").update({ caption }).eq("id", id);
  if (error) throw new Error(error.message);
  return true;
}

export async function deletePhoto(id: string): Promise<boolean> {
  const own = await photoAllowed(id);
  if (!own) return false;
  const client = await fam();
  if (!client) {
    mem.photos = mem.photos.filter((p) => p.id !== id);
    return true;
  }
  // ไฟล์ก่อนแถว: ลบแถวก่อนแล้วไฟล์ลบไม่ได้ จะไม่เหลืออะไรบอกว่าไฟล์ไหนค้าง
  const err = await removeImages(PHOTO_BUCKET, [own.path]);
  if (err) throw new Error(`ลบรูปไม่สำเร็จ: ${err}`);
  const { error } = await client.from("photos").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return true;
}

/* ── เล่มที่ครอบครัวจัดเอง ── */

/** ⚠️ ไม่ตรวจสิทธิ์ ผู้เรียกต้องตรวจมาก่อน */
async function designOf(client: SupabaseClient | null, sessionId: string): Promise<{ design: Design | null; rev: number }> {
  if (!client) return mem.designs[sessionId] ?? { design: null, rev: 0 };
  // ยังไม่ได้รัน schema v12 → เล่มจัดให้อัตโนมัติเหมือนเดิม ไม่ใช่เปิดหนังสือไม่ได้
  const { data } = await client.from("book_designs").select("design, rev").eq("session_id", sessionId).maybeSingle();
  return { design: (data?.design as Design | null) ?? null, rev: (data?.rev as number) ?? 0 };
}

export async function getDesign(sessionId: string): Promise<{ design: Design | null; rev: number }> {
  return (await getSession(sessionId)) ? designOf(await fam(), sessionId) : { design: null, rev: 0 };
}

/**
 * บันทึกเล่มที่จัด · rev = รุ่นที่หน้าจอนี้ถืออยู่ ไม่ตรงกับในคลังแปลว่ามีอีกเครื่องแก้ไปแล้ว ห้ามเขียนทับ
 * คืนรุ่นใหม่ · "conflict" · null = ไม่ใช่ผู้เล่าของคนนี้
 */
export async function saveDesign(sessionId: string, design: Design | null, rev: number): Promise<number | "conflict" | null> {
  if (!(await getSession(sessionId))) return null;
  const client = await fam();
  if (!client) {
    if ((mem.designs[sessionId]?.rev ?? 0) !== rev) return "conflict";
    mem.designs[sessionId] = { design, rev: rev + 1 };
    return rev + 1;
  }
  const row = { design, rev: rev + 1, updated_at: new Date().toISOString() };
  if (rev === 0) {
    const { error } = await client.from("book_designs").insert({ session_id: sessionId, ...row });
    if (error?.code === "23505") return "conflict";
    if (error) throw new Error(error.message);
    return 1;
  }
  const { data, error } = await client.from("book_designs").update(row).eq("session_id", sessionId).eq("rev", rev).select("rev");
  if (error) throw new Error(error.message);
  return data?.length ? rev + 1 : "conflict";
}

/* ── ชื่อเล่มและคำจากครอบครัว ── */

export async function updateBook(
  sessionId: string,
  b: { title: string; note: string; by: string },
): Promise<boolean> {
  if (!(await getSession(sessionId))) return false;
  const client = await fam();
  if (!client) {
    Object.assign(mem.sessions.find((s) => s.id === sessionId)!, { bookTitle: b.title, bookNote: b.note, bookBy: b.by });
    return true;
  }
  const { error } = await client
    .from("sessions")
    .update({ book_title: b.title || null, book_note: b.note || null, book_by: b.by || null })
    .eq("id", sessionId);
  if (error) throw new Error(error.message);
  return true;
}

/** บททั้งหมดของผู้เล่าคนนี้ — ผู้เล่าของคนอื่นคืนว่าง */
export async function listChaptersOfSession(sessionId: string): Promise<Chapter[]> {
  if (!(await getSession(sessionId))) return [];
  const client = await fam();
  if (!client) return mem.chapters.filter((c) => c.sessionId === sessionId);
  const { data } = await client.from("chapters").select().eq("session_id", sessionId);
  return (data ?? []).map(toChapter);
}

/** บทที่คนนี้มีสิทธิ์แก้ — ของคนอื่นคืน null */
export async function getChapter(id: string): Promise<Chapter | null> {
  const client = await fam();
  if (!client) {
    const c = mem.chapters.find((c) => c.id === id);
    return c && (await getSession(c.sessionId)) ? c : null;
  }
  if (!UUID.test(id)) return null;
  const { data } = await client
    .from("chapters")
    .select()
    .eq("id", id)
    .maybeSingle();
  if (!data || !(await canUse(data.user_id as string | null))) return null;
  return toChapter(data);
}

export async function updateChapter(
  id: string,
  patch: Partial<Pick<Chapter, "paragraphs" | "approved" | "title" | "quoteId">>,
): Promise<Chapter | null> {
  if (!(await getChapter(id))) return null;
  const client = await fam();
  if (!client) {
    const c = mem.chapters.find((x) => x.id === id);
    if (!c) return null;
    Object.assign(c, patch);
    return c;
  }
  const { data } = await client
    .from("chapters")
    .update({
      ...(patch.paragraphs ? { paragraphs: patch.paragraphs } : {}),
      ...(patch.approved !== undefined ? { approved: patch.approved } : {}),
      ...(patch.title ? { title: patch.title } : {}),
      ...(patch.quoteId ? { quote_id: patch.quoteId } : {}),
    })
    .eq("id", id)
    .select()
    .maybeSingle();
  return data ? toChapter(data) : null;
}

/** ล้างข้อความก่อน/หลังแก้ที่เก็บไว้วิจัย เหลือแค่ตัวเลข · ⚠️ ไม่ตรวจสิทธิ์ ผู้เรียกต้องตรวจมาก่อน */
async function blankEdits(chapterId: string, paragraphIds?: string[]): Promise<void> {
  const client = await fam();
  if (!client) {
    for (const e of mem.paragraphEdits)
      if (e.chapterId === chapterId && (!paragraphIds || paragraphIds.includes(e.paragraphId))) e.aiText = e.finalText = null;
    return;
  }
  const q = client.from("paragraph_edits").update({ ai_text: null, final_text: null }).eq("chapter_id", chapterId);
  const { error } = await (paragraphIds ? q.in("paragraph_id", paragraphIds) : q);
  if (error) throw new Error(error.message);
}

/**
 * ปุ่มลืม: เอาย่อหน้าที่มาจากถ้อยคำเหล่านี้ออกจาก "ทุกบท" ของท่าน
 * เรื่องเดียวอยู่ได้หลายบท ลบแค่บทที่เปิดอยู่แล้วความลับยังอ่านได้จากอีกบทในลิงก์ที่ส่งไปแล้ว
 */
export async function forgetParagraphs(
  sessionId: string,
  claimIds: string[],
): Promise<{ removed: number; chapters: Chapter[] }> {
  const gone = (p: Chapter["paragraphs"][number]) => p.claimIds.some((id) => claimIds.includes(id));
  const chapters: Chapter[] = [];
  let removed = 0;
  for (const ch of await listChaptersOfSession(sessionId)) {
    const out = ch.paragraphs.filter(gone).map((p) => p.id);
    if (out.length === 0) {
      chapters.push(ch);
      continue;
    }
    await blankEdits(ch.id, out);
    const next = await updateChapter(ch.id, { paragraphs: ch.paragraphs.filter((p) => !gone(p)) });
    if (!next) throw new Error("ลบข้อความในหนังสือไม่สำเร็จ ลองอีกครั้ง");
    removed += out.length;
    chapters.push(next);
  }
  return { removed, chapters };
}

/* ── สิทธิ์ของครอบครัว: ยกเลิกลิงก์ และลบข้อมูลทั้งหมด ──
 * เฉพาะเจ้าของที่ล็อกอินอยู่ ไม่ใช้ canUse() เพราะมันยอม session ทดลองที่ไม่มีเจ้าของด้วย
 */

/**
 * เปลี่ยนรหัสลิงก์ของเล่มนี้ทุกลิงก์ ทั้งเล่มรวมและรายบทที่เคยส่ง · QR ที่พิมพ์ไปแล้วใช้ไม่ได้ทันที
 * false = ไม่ใช่ผู้เล่าของคนนี้
 */
export async function revokeMyBook(sessionId: string): Promise<boolean> {
  const uid = await currentUserId();
  if (!uid) return false;
  const client = await fam();
  if (!client) {
    const s = mem.sessions.find((s) => s.id === sessionId && s.userId === uid);
    if (!s) return false;
    s.bookToken = newToken();
    for (const c of mem.chapters) if (c.sessionId === sessionId) c.shareToken = newToken();
    return true;
  }
  if (!UUID.test(sessionId)) return false;
  const { data, error } = await client
    .from("sessions")
    .update({ book_token: newToken() })
    .eq("id", sessionId)
    .eq("user_id", uid)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) return false;
  await rotateChapterLinks(client, sessionId);
  return true;
}

/** share_token ห้ามซ้ำกัน จึงต้องเปลี่ยนทีละบท */
async function rotateChapterLinks(client: SupabaseClient, sessionId: string) {
  const { data, error } = await client.from("chapters").select("id").eq("session_id", sessionId);
  if (error) throw new Error(error.message);
  const res = await Promise.all(
    (data ?? []).map((c) => client.from("chapters").update({ share_token: newToken() }).eq("id", c.id)),
  );
  const bad = res.find((r) => r.error);
  if (bad?.error) throw new Error(bad.error.message);
}

/**
 * ลบผู้เล่า เสียง ข้อความ และหนังสือทั้งหมดของคนที่ล็อกอินอยู่ — กู้คืนไม่ได้
 *
 * ทำทีละผู้เล่า: ไฟล์เสียงก่อน แล้วค่อยแถวในฐานข้อมูล
 * ถ้าลบแถวก่อนแล้วไฟล์ลบไม่สำเร็จ จะไม่เหลืออะไรบอกว่าไฟล์ไหนต้องลบ เสียงค้างในที่สาธารณะตลอดไป
 * พังกลางทาง → กดซ้ำได้ มันทำต่อจากผู้เล่าที่ยังเหลือ
 *
 * ที่ยังอยู่: บัญชี (ชื่อ รูป อีเมล) ตัวเลขสถิติที่ไม่มีเนื้อหา และคู่คำถิ่นที่ไม่ได้ผูกกับเสียง (ไม่รู้ว่าเป็นของใคร)
 * คืน id ของผู้เล่าที่ลบ ให้หน้าเว็บล้างคลิปที่ค้างในเครื่องด้วย
 * only = ลบเฉพาะผู้เล่าคนนี้ (ถอนความยินยอม) ไม่ใส่ = ทุกคนในบัญชี
 */
export async function deleteMyFamilyData(only?: string): Promise<string[]> {
  const uid = await currentUserId();
  if (!uid) throw new Error("ต้องเข้าสู่ระบบก่อน");
  const done: string[] = [];

  if (!hasSupabase()) {
    for (const s of mem.sessions.filter((s) => s.userId === uid && (!only || s.id === only))) {
      const clips = mem.clips.filter((c) => c.sessionId === s.id);
      const chapters = mem.chapters.filter((c) => c.sessionId === s.id);
      const clipIds = new Set(clips.map((c) => c.id));
      const chapterIds = new Set(chapters.map((c) => c.id));
      const fixes = mem.corrections.filter((c) => c.clipId && clipIds.has(c.clipId));
      mem.corrections = mem.corrections.filter((c) => !fixes.includes(c));
      mem.paragraphEdits = mem.paragraphEdits.filter((e) => !chapterIds.has(e.chapterId));
      mem.feedback = mem.feedback.filter((f) => f.sessionId !== s.id);
      mem.clips = mem.clips.filter((c) => c.sessionId !== s.id);
      mem.chapters = mem.chapters.filter((c) => c.sessionId !== s.id);
      mem.sessions = mem.sessions.filter((x) => x.id !== s.id);
      mem.consents = mem.consents.filter((x) => x.sessionId !== s.id);
      mem.photos = mem.photos.filter((x) => x.sessionId !== s.id);
      delete mem.designs[s.id];
      logWholeDeletion(s.id, uid, clips, chapters, fixes.length);
      done.push(s.id);
    }
    return done;
  }

  const c = supabaseAdmin();
  if (!c) throw new Error("เซิร์ฟเวอร์ยังไม่ได้ตั้ง SUPABASE_SERVICE_ROLE_KEY จึงลบทั้งหมดไม่ได้");
  const must = <T>(r: { data: T; error: { message: string } | null }): T => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };
  if (only && !UUID.test(only)) return [];
  const mine = c.from("sessions").select("id, consent_audio_url").eq("user_id", uid);
  const sessions = must(await (only ? mine.eq("id", only) : mine));
  for (const s of sessions ?? []) {
    const id = s.id as string;
    // ponytail: Supabase คืนไม่เกิน 1,000 แถว — ผู้เล่าคนเดียวมีเกิน 1,000 คลิปเมื่อไรต้องวนอ่าน (readAll)
    const clips = must(await c.from("clips").select().eq("session_id", id)) ?? [];
    const chapters = must(await c.from("chapters").select().eq("session_id", id)) ?? [];
    const err = await removeAudio(c, [
      s.consent_audio_url as string | null,
      ...clips.map((x) => x.audio_url as string),
    ]);
    if (err) throw new Error(`ลบไฟล์เสียงไม่สำเร็จ: ${err}`);
    const signed = must(await c.from("consent_records").select("signature_path, photo_path").eq("session_id", id)) ?? [];
    const errImg = await removeImages(
      CONSENT_BUCKET,
      signed.flatMap((x) => [x.signature_path as string | null, x.photo_path as string | null]),
    );
    if (errImg) throw new Error(`ลบลายเซ็นไม่สำเร็จ: ${errImg}`);
    const pics = must(await c.from("photos").select("path").eq("session_id", id)) ?? [];
    const errPic = await removeImages(PHOTO_BUCKET, pics.map((x) => x.path as string));
    if (errPic) throw new Error(`ลบรูปไม่สำเร็จ: ${errPic}`);
    const fixes = clips.length
      ? must(await c.from("corrections").delete().in("clip_id", clips.map((x) => x.id)).select("id"))
      : [];
    if (chapters.length)
      must(await c.from("paragraph_edits").delete().in("chapter_id", chapters.map((x) => x.id)));
    must(await c.from("feedback").delete().eq("session_id", id));
    // clips chapters photos book_designs และ consent_records หายตามด้วย on delete cascade
    must(await c.from("sessions").delete().eq("id", id).eq("user_id", uid));
    logWholeDeletion(id, uid, clips.map(toClip), chapters.map(toChapter), fixes?.length ?? 0);
    done.push(id);
  }
  // บทของคนนี้ที่อยู่ใต้ session ทดลองซึ่งสร้างก่อนล็อกอิน
  if (!only) must(await c.from("chapters").delete().eq("user_id", uid));
  return done;
}

function logWholeDeletion(
  sessionId: string,
  userId: string,
  clips: Clip[],
  chapters: Chapter[],
  correctionsRemoved: number,
) {
  saveDeletionLog({
    sessionId,
    userId,
    clipsRemoved: clips.length,
    claimsRemoved: clips.reduce((n, c) => n + c.claims.length, 0),
    paragraphsRemoved: chapters.reduce((n, c) => n + c.paragraphs.length, 0),
    correctionsRemoved,
  });
}

/* ═════════════════════ v3: บันทึกการใช้งาน (analytics) ═════════════════════
 *
 * client แบบไม่ผูก cookie ใช้กับงานที่ทำ "หลังตอบผู้ใช้ไปแล้ว" (after())
 * เพราะตอนนั้น request จบแล้ว อ่าน cookie ไม่ได้ และงานพวกนี้ไม่ต้องรู้ว่าใครเป็นคนทำ
 *
 * ตั้งแต่ SQL v13 คนนอกเพิ่มแถวในตารางพวกนี้เองไม่ได้แล้ว (เดิมใครก็ยัดหลักฐานการลบปลอมได้) จึงเขียนด้วยกุญแจเซิร์ฟเวอร์
 * ยังไม่ได้ตั้ง service key → ถอยไปใช้ anon (ใช้ได้จนกว่าจะรัน v13)
 */
let plainClient: SupabaseClient | null = null;
function plain(): SupabaseClient | null {
  if (!hasSupabase()) return null;
  const svc = supabaseAdmin();
  if (svc) return svc;
  plainClient ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return plainClient;
}

/**
 * รันงานหลังส่งคำตอบให้ผู้ใช้แล้ว และไม่ยอมให้ error ใด ๆ ย้อนกลับมาพัง flow ของครอบครัว
 * ใช้ after() เพราะบน Vercel promise ที่ไม่ได้ await อาจถูกตัดทิ้งทันทีที่ตอบเสร็จ
 */
function background(label: string, work: () => Promise<unknown>) {
  const safe = async () => {
    try {
      await work();
    } catch (e) {
      console.warn(`[${label}]`, e instanceof Error ? e.message : e);
    }
  };
  try {
    after(safe);
  } catch {
    // เรียกนอก request (เช่นสคริปต์) — ทำทันทีแทน
    void safe();
  }
}

type Meta = AppEvent["meta"];

/**
 * บันทึกเหตุการณ์ 1 ครั้ง — fire-and-forget
 * ⚠️ meta ห้ามใส่ข้อความที่ผู้ใช้พิมพ์หรือพูด เก็บได้แค่ตัวเลขและรหัส
 */
export function track(
  type: EventType,
  opts: { sessionId?: string | null; region?: Region | null; meta?: Meta } = {},
): void {
  background("track", async () => {
    const sessionId = opts.sessionId ?? null;
    let region = opts.region ?? null;
    const client = plain();
    if (!client) {
      region ??= mem.sessions.find((s) => s.id === sessionId)?.region ?? null;
      mem.events.push({
        id: rid(),
        type,
        sessionId,
        region,
        meta: opts.meta ?? {},
        createdAt: new Date().toISOString(),
      });
      return;
    }
    if (!region && sessionId) {
      const { data } = await client
        .from("sessions")
        .select("region")
        .eq("id", sessionId)
        .maybeSingle();
      region = (data?.region as Region | null) ?? null;
    }
    const { error } = await client
      .from("events")
      .insert({ type, session_id: sessionId, region, meta: opts.meta ?? {} });
    if (error) throw new Error(error.message);
  });
}

/**
 * บัญชีนี้เรียก AI ไปแล้วกี่ครั้งใน 24 ชั่วโมง
 * นับจากฐานข้อมูล เพราะตัวนับใน lib/rate-limit.ts แยกกันต่อเครื่องและหายเมื่อเริ่มใหม่ กันบิลค่า AI ไม่อยู่
 * ponytail: ดูแค่ผู้เล่า 100 คนล่าสุดของบัญชี (รหัสต้องใส่ใน URL ของคำถาม) · ไม่นับการช่วยคิดคำถาม ซึ่งถูกมาก
 * และลบผู้เล่าแล้วเลขของท่านหายไปด้วย · เพดานเงินจริงต้องตั้งงบที่ Google
 */
export async function aiCallsToday(): Promise<number> {
  const uid = await currentUserId();
  if (!uid) return 0;
  const types = ["clip_submitted", "compose_ok", "compose_fail"];
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const ids = (await listSessionsOfUser(uid)).slice(0, 100).map((s) => s.id);
  const client = await fam();
  if (!client) return mem.events.filter((e) => types.includes(e.type) && ids.includes(e.sessionId ?? "") && e.createdAt >= since).length;
  const { count } = await client
    .from("events")
    .select("id", { count: "exact", head: true })
    .in("type", types)
    .in("session_id", ids)
    .gte("created_at", since);
  return count ?? 0;
}

/** การแก้ย่อหน้าของครอบครัว 1 ครั้ง — ข้อความเก็บเฉพาะเมื่อยอมให้วิจัย (ผู้เรียกตัดสิน) */
export function saveParagraphEdit(
  e: Omit<ParagraphEdit, "id" | "createdAt">,
): void {
  background("paragraph_edit", async () => {
    const client = plain();
    if (!client) {
      mem.paragraphEdits.push({
        ...e,
        id: rid(),
        createdAt: new Date().toISOString(),
      });
      return;
    }
    const { error } = await client.from("paragraph_edits").insert({
      chapter_id: e.chapterId,
      paragraph_id: e.paragraphId,
      ai_text: e.aiText,
      final_text: e.finalText,
      edit_distance: e.editDistance,
      len_delta: e.lenDelta,
    });
    if (error) throw new Error(error.message);
  });
}

/** หลักฐานการลบ (PDPA) — มีแค่จำนวน ห้ามส่งเนื้อหาที่ถูกลบเข้ามา */
export function saveDeletionLog(
  e: Omit<DeletionLog, "id" | "createdAt">,
): void {
  background("deletion_log", async () => {
    const client = plain();
    if (!client) {
      mem.deletionLog.push({
        ...e,
        id: rid(),
        createdAt: new Date().toISOString(),
      });
      return;
    }
    const { error } = await client.from("deletion_log").insert({
      session_id: e.sessionId,
      user_id: e.userId,
      clips_removed: e.clipsRemoved,
      claims_removed: e.claimsRemoved,
      paragraphs_removed: e.paragraphsRemoved,
      corrections_removed: e.correctionsRemoved,
    });
    if (error) throw new Error(error.message);
  });
}

/** กล่อง "อยากให้ปรับปรุงอะไร" — รอผลจริง เพราะผู้ใช้ต้องรู้ว่าส่งถึงแล้ว */
export async function saveFeedback(
  f: Pick<Feedback, "sessionId" | "rating" | "text" | "page">,
): Promise<void> {
  const client = plain();
  if (!client) {
    mem.feedback.push({
      ...f,
      id: rid(),
      read: false,
      createdAt: new Date().toISOString(),
    });
    return;
  }
  const { error } = await client.from("feedback").insert({
    session_id: f.sessionId,
    rating: f.rating,
    text: f.text,
    page: f.page,
  });
  if (error) throw new Error(error.message);
}

/* ═════════════════════ v3: ชุดคำถาม (question_bank) ═════════════════════
 *
 * แอปอ่านจากฐานข้อมูล ถ้าไม่มี Supabase หรืออ่านไม่ได้ ถอยไปใช้ data/questions.json
 * id ของข้อเดิมเป็น "<หัวข้อ>-<ลำดับ>" ตรงกับที่ seed ไว้ใน schema
 * สถิติของคำถามจึงต่อกันได้ไม่ว่าจะรันโหมดไหน
 */
const jsonTopics = questionsJson as Topic[];

function seedBank(): BankQuestion[] {
  return jsonTopics.flatMap((t) =>
    t.questions.map((q, i) => ({
      id: `${t.id}-${i + 1}`,
      topic: t.id,
      text: q.text,
      order: i + 1,
      hidden: false,
      sensitive: q.sensitive === true,
    })),
  );
}

const toBank = (d: Record<string, unknown>): BankQuestion => ({
  id: d.id as string,
  topic: d.topic as string,
  text: d.text as string,
  order: (d.sort_order as number) ?? 0,
  hidden: d.hidden === true,
  sensitive: d.sensitive === true,
});

function topicsFromBank(rows: BankQuestion[]): Topic[] {
  const seed = seedBank();
  return jsonTopics.map((t) => {
    // หัวข้อที่เพิ่มใน questions.json ทีหลัง และยังไม่ได้รัน SQL ใส่ฐานข้อมูล → ใช้คำถามจากไฟล์ไปก่อน
    const own = rows.some((q) => q.topic === t.id) ? rows : seed;
    return {
      ...t,
      questions: own
        .filter((q) => q.topic === t.id && !q.hidden)
        .sort((a, b) => a.order - b.order)
        .map((q) => ({
          id: q.id,
          text: q.text,
          ...(q.sensitive ? { sensitive: true } : {}),
        })),
    };
  });
}

/** หัวข้อทั้งหมดพร้อมคำถามที่ไม่ได้ซ่อน — ใช้แทน `topics` จาก lib/demo ในหน้าจริง */
export async function listTopics(): Promise<Topic[]> {
  const client = plain();
  if (!client) return topicsFromBank(mem.bank ?? seedBank());
  // อ่านรวมข้อที่ซ่อน เพื่อแยกให้ออกว่าหัวข้อไหน "ยังไม่ได้ seed" กับหัวข้อไหน "ซ่อนหมดทุกข้อ"
  const { data, error } = await client.from("question_bank").select().abortSignal(AbortSignal.timeout(3000));
  // ฐานข้อมูลไม่ตอบใน 3 วินาที หรือตารางยังไม่ได้สร้าง หรือว่าง = ยังไม่ได้รัน schema v3 → ใช้ไฟล์เดิมไปก่อน แอปต้องไม่พัง
  if (error || !data?.length) return topicsFromBank(seedBank());
  return topicsFromBank(data.map(toBank));
}

/* ═════════════════════ v3: ฟังก์ชันของหน้าแอดมิน ═════════════════════
 *
 * ทุกฟังก์ชันรับ Admin เป็นอาร์กิวเมนต์แรก ซึ่งสร้างได้จาก requireAdmin() เท่านั้น
 * โหมด Supabase อ่านด้วย service role (ตารางใหม่ปิดการอ่านจาก anon ไว้)
 * ถ้ายังไม่ได้ตั้ง key ให้บอกตรง ๆ แทนที่จะแอบใช้สิทธิ์ของผู้ใช้แล้วได้ตัวเลขไม่ครบ
 */
export class AdminConfigError extends Error {}

// รับ Admin ไว้เพื่อบังคับที่ระดับ type ว่าต้องผ่าน requireAdmin() มาก่อน ไม่ได้ใช้ค่าข้างใน
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function adminDb(_admin: Admin): SupabaseClient | null {
  if (!hasSupabase()) return null;
  const c = supabaseAdmin();
  if (!c) {
    throw new AdminConfigError(
      "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY บนเซิร์ฟเวอร์ หน้าดูแลระบบจึงอ่านข้อมูลไม่ได้",
    );
  }
  return c;
}

/**
 * Supabase คืนครั้งละไม่เกิน 1,000 แถว ถ้าไม่วนอ่านจนหมด ตัวเลขบนหน้าแอดมินจะค้างที่ 1,000 เงียบ ๆ
 * ponytail: ดึงทั้งตารางมานับในโค้ด ใช้ได้สบายถึงหลักหมื่นแถว เกินนั้นย้ายไปเป็น SQL view
 */
async function readAll(
  c: SupabaseClient,
  table: string,
  cols: string,
  since?: string | null,
): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 1000) {
    let q = c
      .from(table)
      .select(cols)
      .order("created_at")
      .range(from, from + 999);
    if (since) q = q.gte("created_at", since);
    const { data, error } = await q;
    if (error) throw new Error(`${table}: ${error.message}`);
    const rows = (data ?? []) as unknown as Record<string, unknown>[];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

/** หมวดความสัมพันธ์ — เก็บแทนข้อความเต็ม เพราะ "ยายของนิค" มีชื่อหลานอยู่ในนั้น */
export type RelationCategory =
  "grandmother" | "grandfather" | "parent" | "relative" | "other";
export function relationCategory(relation: string): RelationCategory {
  const r = relation.trim();
  if (/^(คุณ)?(ยาย|ย่า)/.test(r)) return "grandmother";
  if (/^(คุณ)?(ตา|ปู่)/.test(r)) return "grandfather";
  if (/^(คุณ)?(พ่อ|แม่)/.test(r)) return "parent";
  if (/^(คุณ)?(ลุง|ป้า|น้า|อา|ทวด)/.test(r)) return "relative";
  return "other";
}

/** session ในสายตาแอดมิน — ไม่มีชื่อ ไม่มีความสัมพันธ์เต็ม ไม่มีเสียง */
export type AdminSession = {
  id: string;
  userId: string | null;
  region: Region | null;
  visitFrequency: Session["visitFrequency"] | null;
  relationCategory: RelationCategory;
  topic: string;
  /** มีความยินยอมแล้ว (อัดเสียง หรือยืนยันเป็นลายลักษณ์อักษร) */
  hasConsent: boolean;
  consentMethod: "voice" | "written" | null;
  researchConsent: boolean;
  audioTrainingConsent: boolean;
  createdAt: string;
};
export type AdminClip = {
  id: string;
  sessionId: string;
  durationMs: number;
  claims: number;
  createdAt: string;
};
export type AdminChapter = {
  id: string;
  sessionId: string;
  approved: boolean;
  paragraphs: number;
  flags: number;
  createdAt: string;
};

/** ชุดข้อมูลรวมสำหรับหน้าสรุป — ตัดเนื้อหาออกตั้งแต่ชั้นนี้ หน้าเว็บจึงไม่มีทางเผลอแสดง */
export type AdminSnapshot = {
  accounts: number | null;
  /** ทุก session ไม่กรองตามวัน — ใช้หาภาคของคลิป/บท หน้าเว็บกรองตามวันเอง */
  sessions: AdminSession[];
  clips: AdminClip[];
  chapters: AdminChapter[];
  corrections: Correction[];
  events: AppEvent[];
  paragraphEdits: ParagraphEdit[];
  feedback: Feedback[];
};

const toAdminSession = (s: {
  id: string;
  userId?: string | null;
  region?: Region | null;
  visitFrequency?: Session["visitFrequency"] | null;
  relation: string;
  topic: string;
  consentAudioUrl: string | null;
  consentMethod?: Session["consentMethod"] | null;
  researchConsent?: boolean;
  audioTrainingConsent?: boolean;
  createdAt: string;
}): AdminSession => ({
  id: s.id,
  userId: s.userId ?? null,
  region: s.region ?? null,
  visitFrequency: s.visitFrequency ?? null,
  relationCategory: relationCategory(s.relation),
  // ชื่อเรื่องที่ครอบครัวตั้งเองมีชื่อคนได้ หน้าแอดมินและไฟล์ส่งออกจึงเห็นแค่ว่า "ตั้งเอง"
  topic: !s.topic || /^[a-z]{1,20}$/.test(s.topic) ? s.topic : "own",
  hasConsent: Boolean(s.consentAudioUrl) || s.consentMethod === "written",
  consentMethod: s.consentAudioUrl
    ? "voice"
    : s.consentMethod === "written"
      ? "written"
      : null,
  researchConsent: s.researchConsent === true,
  audioTrainingConsent: s.audioTrainingConsent === true,
  createdAt: s.createdAt,
});

const toCorrection = (d: Record<string, unknown>): Correction => ({
  id: d.id as string,
  asrText: d.asr_text as string,
  humanText: d.human_text as string,
  region: (d.region as Region | null) ?? undefined,
  clipId: (d.clip_id as string | null) ?? null,
  spanStartMs: (d.span_start_ms as number | null) ?? null,
  createdAt: d.created_at as string,
  status: ((d.status as CorrectionStatus | null) ??
    "pending") as CorrectionStatus,
  reviewedBy: (d.reviewed_by as string | null) ?? null,
  reviewedAt: (d.reviewed_at as string | null) ?? null,
});

const toEvent = (d: Record<string, unknown>): AppEvent => ({
  id: d.id as string,
  type: d.type as EventType,
  sessionId: (d.session_id as string | null) ?? null,
  region: (d.region as Region | null) ?? null,
  meta: (d.meta as Meta) ?? {},
  createdAt: d.created_at as string,
});

const toFeedback = (d: Record<string, unknown>): Feedback => ({
  id: d.id as string,
  sessionId: (d.session_id as string | null) ?? null,
  rating: (d.rating as number | null) ?? null,
  text: (d.text as string) ?? "",
  page: (d.page as string) ?? "",
  read: d.read === true,
  createdAt: d.created_at as string,
});

const toEdit = (d: Record<string, unknown>): ParagraphEdit => ({
  id: d.id as string,
  chapterId: d.chapter_id as string,
  paragraphId: d.paragraph_id as string,
  aiText: (d.ai_text as string | null) ?? null,
  finalText: (d.final_text as string | null) ?? null,
  editDistance: (d.edit_distance as number) ?? 0,
  lenDelta: (d.len_delta as number) ?? 0,
  createdAt: d.created_at as string,
});

/** ทุกอย่างที่หน้าสรุปต้องใช้ ในช่วงเวลาที่เลือก (since = null คือทั้งหมด) */
export async function adminSnapshot(
  admin: Admin,
  since: string | null,
): Promise<AdminSnapshot> {
  const c = adminDb(admin);
  const inRange = (t: string) => !since || t >= since;
  if (!c) {
    return {
      accounts: new Set(mem.sessions.map((s) => s.userId).filter(Boolean)).size,
      sessions: mem.sessions.map(toAdminSession),
      clips: mem.clips
        .filter((x) => inRange(x.createdAt))
        .map((x) => ({
          id: x.id,
          sessionId: x.sessionId,
          durationMs: x.durationMs,
          claims: x.claims.length,
          createdAt: x.createdAt,
        })),
      chapters: mem.chapters
        .map((x) => ({
          id: x.id,
          sessionId: x.sessionId,
          approved: x.approved,
          paragraphs: x.paragraphs.length,
          flags: x.paragraphs.reduce((n, p) => n + p.flags.length, 0),
          // โหมด memory ไม่ได้เก็บเวลาสร้างบท ใช้เวลาของ session แทน
          createdAt:
            mem.sessions.find((s) => s.id === x.sessionId)?.createdAt ?? "",
        }))
        .filter((x) => inRange(x.createdAt)),
      corrections: mem.corrections.filter((x) => inRange(x.createdAt)),
      events: mem.events.filter((x) => inRange(x.createdAt)),
      paragraphEdits: mem.paragraphEdits.filter((x) => inRange(x.createdAt)),
      feedback: mem.feedback.filter((x) => inRange(x.createdAt)),
    };
  }

  const [
    sessions,
    clips,
    chapters,
    corrections,
    events,
    edits,
    feedback,
    accounts,
  ] = await Promise.all([
    // sessions อ่านทั้งหมดเสมอ เพราะต้องใช้หาภาคของคลิป/บทในช่วงที่เลือก (หน้าเว็บกรองตามวันเอง)
    readAll(
      c,
      "sessions",
      "id,user_id,region,visit_frequency,relation,topic,consent_audio_url,consent_method,research_consent,audio_training_consent,created_at",
    ),
    readAll(c, "clips", "id,session_id,duration_ms,claims,created_at", since),
    readAll(
      c,
      "chapters",
      "id,session_id,approved,paragraphs,created_at",
      since,
    ),
    readAll(c, "corrections", "*", since),
    readAll(c, "events", "*", since),
    readAll(c, "paragraph_edits", "*", since),
    readAll(c, "feedback", "*", since),
    countAccounts(c),
  ]);

  return {
    accounts,
    sessions: sessions.map((d) =>
      toAdminSession({
        id: d.id as string,
        userId: (d.user_id as string | null) ?? null,
        region: (d.region as Region | null) ?? null,
        visitFrequency:
          (d.visit_frequency as Session["visitFrequency"] | null) ?? null,
        relation: (d.relation as string) ?? "",
        topic: (d.topic as string) ?? "",
        consentAudioUrl: (d.consent_audio_url as string | null) ?? null,
        consentMethod:
          (d.consent_method as Session["consentMethod"] | null) ?? null,
        researchConsent: d.research_consent === true,
        audioTrainingConsent: d.audio_training_consent === true,
        createdAt: d.created_at as string,
      }),
    ),
    clips: clips.map((d) => ({
      id: d.id as string,
      sessionId: d.session_id as string,
      durationMs: (d.duration_ms as number) ?? 0,
      claims: ((d.claims as unknown[]) ?? []).length,
      createdAt: d.created_at as string,
    })),
    chapters: chapters.map((d) => {
      const ps = (d.paragraphs as Chapter["paragraphs"]) ?? [];
      return {
        id: d.id as string,
        sessionId: d.session_id as string,
        approved: d.approved === true,
        paragraphs: ps.length,
        flags: ps.reduce((n, p) => n + (p.flags?.length ?? 0), 0),
        createdAt: d.created_at as string,
      };
    }),
    corrections: corrections.map(toCorrection),
    events: events.map(toEvent),
    paragraphEdits: edits.map(toEdit),
    feedback: feedback.map(toFeedback),
  };
}

/** จำนวนบัญชีทั้งหมด — อ่านจาก Auth ได้เฉพาะด้วย service role */
async function countAccounts(c: SupabaseClient): Promise<number | null> {
  try {
    let total = 0;
    for (let page = 1; ; page++) {
      const { data, error } = await c.auth.admin.listUsers({
        page,
        perPage: 1000,
      });
      if (error) return null;
      total += data.users.length;
      if (data.users.length < 1000) return total;
    }
  } catch {
    return null;
  }
}

/** งานที่รอทีมงานอยู่ (ไม่ขึ้นกับช่วงเวลาที่เลือก) — ใช้บนหน้าภาพรวม */
export async function adminInbox(
  admin: Admin,
): Promise<{ pendingCorrections: number; unreadFeedback: number }> {
  const c = adminDb(admin);
  if (!c) {
    return {
      pendingCorrections: mem.corrections.filter(
        (x) => (x.status ?? "pending") === "pending",
      ).length,
      unreadFeedback: mem.feedback.filter((x) => !x.read).length,
    };
  }
  const [a, b] = await Promise.all([
    c
      .from("corrections")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    c
      .from("feedback")
      .select("id", { count: "exact", head: true })
      .eq("read", false),
  ]);
  return { pendingCorrections: a.count ?? 0, unreadFeedback: b.count ?? 0 };
}

/* ── ชุดคำถาม: ฝั่งแอดมิน (เห็นข้อที่ซ่อนด้วย) ── */

export async function adminListBank(admin: Admin): Promise<BankQuestion[]> {
  const c = adminDb(admin);
  if (!c)
    return [...(mem.bank ?? seedBank())].sort((a, b) => a.order - b.order);
  const { data, error } = await c
    .from("question_bank")
    .select()
    .order("sort_order");
  if (error) throw new Error(`question_bank: ${error.message}`);
  return (data ?? []).map(toBank);
}

/** เพิ่ม (ไม่มี id) หรือแก้ (มี id) คำถาม 1 ข้อ */
export async function adminSaveQuestion(
  admin: Admin,
  q: {
    id?: string;
    topic: string;
    text: string;
    hidden: boolean;
    sensitive: boolean;
  },
): Promise<void> {
  const c = adminDb(admin);
  const all = await adminListBank(admin);
  const nextOrder =
    Math.max(0, ...all.filter((x) => x.topic === q.topic).map((x) => x.order)) +
    1;
  if (!c) {
    mem.bank ??= seedBank();
    const cur = q.id ? mem.bank.find((x) => x.id === q.id) : undefined;
    if (cur)
      Object.assign(cur, {
        text: q.text,
        hidden: q.hidden,
        sensitive: q.sensitive,
      });
    else
      mem.bank.push({
        id: rid(),
        topic: q.topic,
        text: q.text,
        order: nextOrder,
        hidden: q.hidden,
        sensitive: q.sensitive,
      });
    return;
  }
  const { error } = q.id
    ? await c
        .from("question_bank")
        .update({ text: q.text, hidden: q.hidden, sensitive: q.sensitive })
        .eq("id", q.id)
    : await c.from("question_bank").insert({
        topic: q.topic,
        text: q.text,
        sort_order: nextOrder,
        hidden: q.hidden,
        sensitive: q.sensitive,
      });
  if (error) throw new Error(error.message);
}

/** เลื่อนคำถามขึ้น/ลง 1 ตำแหน่งภายในหัวข้อเดียวกัน (สลับลำดับกับข้อข้างเคียง) */
export async function adminMoveQuestion(
  admin: Admin,
  id: string,
  dir: -1 | 1,
): Promise<void> {
  const all = await adminListBank(admin);
  const me = all.find((x) => x.id === id);
  if (!me) return;
  const siblings = all
    .filter((x) => x.topic === me.topic)
    .sort((a, b) => a.order - b.order);
  const i = siblings.findIndex((x) => x.id === id);
  const other = siblings[i + dir];
  if (!other) return;
  // ลำดับเดิมอาจซ้ำกันได้ (seed กับข้อใหม่) จึงเขียนลำดับใหม่ทั้งหัวข้อแทนการสลับเลขสองตัว
  [siblings[i], siblings[i + dir]] = [other, me];
  const c = adminDb(admin);
  if (!c) {
    mem.bank ??= seedBank();
    siblings.forEach((s, n) => {
      const row = mem.bank!.find((x) => x.id === s.id);
      if (row) row.order = n + 1;
    });
    return;
  }
  for (const [n, s] of siblings.entries()) {
    if (s.order === n + 1) continue;
    const { error } = await c
      .from("question_bank")
      .update({ sort_order: n + 1 })
      .eq("id", s.id);
    if (error) throw new Error(error.message);
  }
}

/* ── คลังคำถิ่น ── */

/** คู่คำถิ่น + ธงว่าผูกกับเสียงได้ไหม (session ยอมให้ใช้เสียงฝึก AI) */
export type AdminCorrection = Correction & { audioConsent: boolean };

export async function adminCorrections(
  admin: Admin,
): Promise<AdminCorrection[]> {
  const c = adminDb(admin);
  if (!c) {
    return mem.corrections.map((x) => {
      const sid = mem.clips.find((cl) => cl.id === x.clipId)?.sessionId;
      const s = mem.sessions.find((ss) => ss.id === sid);
      return {
        ...x,
        status: x.status ?? "pending",
        audioConsent: s?.audioTrainingConsent === true,
      };
    });
  }
  const rows = (await readAll(c, "corrections", "*")).map(toCorrection);
  const clipIds = [
    ...new Set(
      rows.map((r) => r.clipId).filter((x): x is string => Boolean(x)),
    ),
  ];
  const consentOfClip = new Map<string, boolean>();
  // ponytail: in() ทีละ 200 id ถ้าคู่ที่ผูกเสียงมีเป็นหมื่น ค่อยย้ายไปทำเป็น SQL view
  for (let i = 0; i < clipIds.length; i += 200) {
    const { data, error } = await c
      .from("clips")
      .select("id, sessions(audio_training_consent)")
      .in("id", clipIds.slice(i, i + 200));
    if (error) throw new Error(error.message);
    for (const d of (data ?? []) as unknown as {
      id: string;
      sessions: { audio_training_consent: boolean } | null;
    }[]) {
      consentOfClip.set(d.id, d.sessions?.audio_training_consent === true);
    }
  }
  return rows.map((r) => ({
    ...r,
    audioConsent: r.clipId ? consentOfClip.get(r.clipId) === true : false,
  }));
}

export async function adminReviewCorrection(
  admin: Admin,
  id: string,
  status: CorrectionStatus,
  /** ทีมแก้คำที่ครอบครัวพิมพ์ผิดก่อนกดรับ — ดีกว่าปัดตกทั้งคู่ทิ้ง */
  humanText?: string,
): Promise<void> {
  const reviewedBy = status === "pending" ? null : admin.email;
  const reviewedAt = status === "pending" ? null : new Date().toISOString();
  const c = adminDb(admin);
  if (!c) {
    const x = mem.corrections.find((r) => r.id === id);
    if (x)
      Object.assign(
        x,
        { status, reviewedBy, reviewedAt },
        humanText ? { humanText } : {},
      );
    return;
  }
  const { error } = await c
    .from("corrections")
    .update({
      status,
      reviewed_by: reviewedBy,
      reviewed_at: reviewedAt,
      ...(humanText ? { human_text: humanText } : {}),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

/* ── ข้อมูลวิจัย ── */

/** บันทึกว่าทีมงานคนไหนเปิดดูเนื้อหาจริงอะไร — ต้องรอให้บันทึกสำเร็จก่อนแสดงเนื้อหา */
async function logAccess(
  admin: Admin,
  sessionId: string | null,
  viewed: string,
): Promise<void> {
  const c = adminDb(admin);
  if (!c) {
    mem.accessLog.push({
      id: rid(),
      adminEmail: admin.email,
      sessionId,
      viewed,
      createdAt: new Date().toISOString(),
    });
    return;
  }
  const { error } = await c
    .from("admin_access_log")
    .insert({ admin_email: admin.email, session_id: sessionId, viewed });
  // บันทึกไม่ได้ = ห้ามเปิดเนื้อหา ไม่งั้นการเปิดครั้งนี้จะไม่มีร่องรอย
  if (error)
    throw new Error(`บันทึกการเข้าถึงไม่สำเร็จ จึงยังเปิดเนื้อหาไม่ได้: ${error.message}`);
}

export type SessionDetail = {
  session: AdminSession;
  clips: Pick<
    Clip,
    "id" | "question" | "audioUrl" | "durationMs" | "transcript" | "claims"
  >[];
  chapters: Pick<Chapter, "id" | "title" | "approved" | "paragraphs">[];
};

/**
 * เนื้อหาจริงของ 1 ครอบครัว — เปิดได้เฉพาะ session ที่ยอมให้วิจัย และทุกครั้งถูกบันทึก
 * คืน "forbidden" ถ้าไม่ได้ยินยอม (แม้คนเปิดจะเป็นแอดมินก็ตาม)
 * ไม่ส่งชื่อผู้สูงอายุและความสัมพันธ์ออกไป เพราะงานวิจัยไม่จำเป็นต้องรู้
 */
export async function adminSessionDetail(
  admin: Admin,
  id: string,
): Promise<SessionDetail | "forbidden" | null> {
  const c = adminDb(admin);
  let raw: (Session & { userId?: string | null }) | null;
  if (!c) raw = mem.sessions.find((s) => s.id === id) ?? null;
  else {
    const { data } = await c
      .from("sessions")
      .select()
      .eq("id", id)
      .maybeSingle();
    raw = data
      ? { ...toSession(data), userId: (data.user_id as string | null) ?? null }
      : null;
  }
  if (!raw) return null;
  if (raw.researchConsent !== true) return "forbidden";

  await logAccess(admin, id, "บทถอดเสียง เสียง และย่อหน้า");

  let clips: Clip[];
  let chapters: Chapter[];
  if (!c) {
    clips = mem.clips.filter((x) => x.sessionId === id);
    chapters = mem.chapters.filter((x) => x.sessionId === id);
  } else {
    const [a, b] = await Promise.all([
      c.from("clips").select().eq("session_id", id).order("created_at"),
      c.from("chapters").select().eq("session_id", id).order("created_at"),
    ]);
    clips = (a.data ?? []).map(toClip);
    chapters = (b.data ?? []).map(toChapter);
    // ลิงก์อายุ 1 ชั่วโมง ออกให้หลังบันทึกการเข้าถึงแล้วเท่านั้น หมดอายุแล้วเปิดหน้าใหม่ = ถูกบันทึกอีกครั้ง
    clips = await Promise.all(
      clips.map(async (x) => {
        const path = audioPath(x.audioUrl);
        const link = path && (await c.storage.from(AUDIO_BUCKET).createSignedUrl(path, 3600)).data?.signedUrl;
        return { ...x, audioUrl: link || "" };
      }),
    );
  }
  return {
    session: toAdminSession(raw),
    clips: clips.map(
      ({ id, question, audioUrl, durationMs, transcript, claims }) => ({
        id,
        question,
        audioUrl,
        durationMs,
        transcript,
        claims,
      }),
    ),
    chapters: chapters.map(({ id, title, approved, paragraphs }) => ({
      id,
      title,
      approved,
      paragraphs,
    })),
  };
}

/** บทถอดเสียงของ session ที่ยอมให้วิจัยเท่านั้น สำหรับไฟล์ส่งออก — บันทึกการเข้าถึงทุกครั้ง */
export async function adminConsentedTranscripts(admin: Admin): Promise<
  {
    sessionId: string;
    topic: string;
    region: Region | null;
    question: string;
    transcript: string;
    durationMs: number;
  }[]
> {
  const snap = await adminSnapshot(admin, null);
  const ok = new Map(
    snap.sessions.filter((s) => s.researchConsent).map((s) => [s.id, s]),
  );
  await logAccess(admin, null, `ส่งออกบทถอดเสียง ${ok.size} ครอบครัว`);
  const c = adminDb(admin);
  let clips: Clip[] = [];
  if (!c) clips = mem.clips.filter((x) => ok.has(x.sessionId));
  else {
    const ids = [...ok.keys()];
    for (let i = 0; i < ids.length; i += 200) {
      const { data, error } = await c
        .from("clips")
        .select()
        .in("session_id", ids.slice(i, i + 200));
      if (error) throw new Error(error.message);
      clips.push(...(data ?? []).map(toClip));
    }
  }
  const names = new Map<string, string>();
  if (!c) for (const s of mem.sessions) names.set(s.id, s.elderName);
  else for (const d of await readAll(c, "sessions", "id,elder_name")) names.set(d.id as string, d.elder_name as string);
  return clips.map((x) => {
    const hide = nameHider(names.get(x.sessionId) ?? "");
    return {
      sessionId: x.sessionId,
      topic: ok.get(x.sessionId)?.topic ?? "",
      region: ok.get(x.sessionId)?.region ?? null,
      question: hide(x.question),
      transcript: hide(x.transcript),
      durationMs: x.durationMs,
    };
  });
}

/* ── ความเป็นส่วนตัว ── */

export async function adminDeletionLog(
  admin: Admin,
  limit = 100,
): Promise<DeletionLog[]> {
  const c = adminDb(admin);
  if (!c) return [...mem.deletionLog].reverse().slice(0, limit);
  const { data, error } = await c
    .from("deletion_log")
    .select()
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`deletion_log: ${error.message}`);
  return (data ?? []).map((d) => ({
    id: d.id,
    sessionId: d.session_id,
    userId: d.user_id,
    clipsRemoved: d.clips_removed,
    claimsRemoved: d.claims_removed,
    paragraphsRemoved: d.paragraphs_removed,
    correctionsRemoved: d.corrections_removed,
    createdAt: d.created_at,
  }));
}

export async function adminAccessLog(
  admin: Admin,
  limit = 100,
): Promise<AdminAccessLog[]> {
  const c = adminDb(admin);
  if (!c) return [...mem.accessLog].reverse().slice(0, limit);
  const { data, error } = await c
    .from("admin_access_log")
    .select()
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`admin_access_log: ${error.message}`);
  return (data ?? []).map((d) => ({
    id: d.id,
    adminEmail: d.admin_email,
    sessionId: d.session_id,
    viewed: d.viewed,
    createdAt: d.created_at,
  }));
}

/**
 * เพิกถอนลิงก์หนังสือ — ออก token ใหม่ ลิงก์และ QR เดิมใช้ไม่ได้ทันที
 * ครอบครัวเห็นลิงก์ใหม่ในหน้าตรวจของตัวเอง ทีมงานจึงไม่ต้องรู้ลิงก์ใหม่
 */
export async function adminRevokeShareToken(
  admin: Admin,
  token: string,
): Promise<boolean> {
  const c = adminDb(admin);
  if (!c) {
    const ch = mem.chapters.find((x) => x.shareToken === token);
    const s = mem.sessions.find((x) => x.bookToken === token);
    if (!ch && !s) return false;
    await logAccess(admin, ch?.sessionId ?? s!.id, "ยกเลิกลิงก์หนังสือ");
    if (ch) ch.shareToken = newToken();
    if (s) s.bookToken = newToken();
    return true;
  }
  // ลิงก์เป็นได้ทั้งเล่มรวมและรายบท
  for (const [table, column, id] of [["chapters", "share_token", "session_id"], ["sessions", "book_token", "id"]] as const) {
    const { data, error } = await c.from(table).update({ [column]: newToken() }).eq(column, token).select(id);
    if (error) throw new Error(error.message);
    if (data?.length) {
      await logAccess(admin, (data[0] as Record<string, string>)[id], "ยกเลิกลิงก์หนังสือ");
      return true;
    }
  }
  return false;
}

/* ── ความเห็นผู้ใช้ ── */

export async function adminFeedbackList(
  admin: Admin,
  since: string | null,
): Promise<Feedback[]> {
  const c = adminDb(admin);
  if (!c)
    return mem.feedback.filter((f) => !since || f.createdAt >= since).reverse();
  return (await readAll(c, "feedback", "*", since)).map(toFeedback).reverse();
}

export async function adminMarkFeedback(
  admin: Admin,
  id: string,
  read: boolean,
): Promise<void> {
  const c = adminDb(admin);
  if (!c) {
    const f = mem.feedback.find((x) => x.id === id);
    if (f) f.read = read;
    return;
  }
  const { error } = await c.from("feedback").update({ read }).eq("id", id);
  if (error) throw new Error(error.message);
}

/* ── สุขภาพระบบ ── */

/** พื้นที่ที่ไฟล์เสียงใช้ (ไบต์) — null ถ้าอ่านไม่ได้ */
export async function adminStorageBytes(admin: Admin): Promise<number | null> {
  const c = adminDb(admin);
  if (!c) {
    // โหมด memory เก็บเสียงเป็น data URL ขนาดจริงประมาณ 3/4 ของความยาว base64
    const urls = [
      ...mem.clips.map((x) => x.audioUrl),
      ...mem.sessions.map((s) => s.consentAudioUrl ?? ""),
    ];
    return Math.round(urls.reduce((n, u) => n + u.length * 0.75, 0));
  }
  try {
    let total = 0;
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await c.storage
        .from(AUDIO_BUCKET)
        .list("", { limit: 1000, offset });
      if (error) return null;
      total += (data ?? []).reduce(
        (n, f) => n + (Number(f.metadata?.size) || 0),
        0,
      );
      if ((data?.length ?? 0) < 1000) return total;
    }
  } catch {
    return null;
  }
}

/* ── ทีมงาน ── */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const normalizeEmail = (e: string) => e.trim().toLowerCase();
export const isEmail = (e: string) => e.length <= 254 && EMAIL.test(e);

/**
 * สิทธิ์ในทีมของอีเมลนี้ — ด่านตรวจสิทธิ์เรียกอันนี้ "ก่อน" จะมี Admin จึงรับ Admin ไม่ได้
 * ไม่มี service-role key หรือยังไม่ได้สร้างตาราง → null (เจ้าของใน ADMIN_EMAILS ยังเข้าได้ตามปกติ)
 */
export async function teamRole(email: string): Promise<AdminRole | null> {
  if (!hasSupabase()) {
    const m = mem.team.find((m) => m.email === email);
    return m ? (m.role ?? "admin") : null;
  }
  const c = supabaseAdmin();
  if (!c) return null;
  const { data } = await c
    .from("admin_members")
    .select("email, role")
    .eq("email", email)
    .maybeSingle();
  return data ? ((data.role as AdminRole | null) ?? "admin") : null;
}

const toMember = (d: Record<string, string>): TeamMember => ({
  email: d.email,
  addedBy: d.added_by,
  createdAt: d.created_at,
  role: (d.role as AdminRole) ?? "admin",
});

export async function adminTeamList(admin: Admin): Promise<TeamMember[]> {
  const c = adminDb(admin);
  if (!c) return mem.team.map((m) => ({ ...m, role: m.role ?? "admin" }));
  const { data, error } = await c
    .from("admin_members")
    .select()
    .order("created_at");
  if (error)
    throw new Error(
      `admin_members: ${error.message} (รัน SQL ส่วน v4 และ v7 ใน supabase/schema.sql แล้วหรือยัง)`,
    );
  return (data ?? []).map(toMember);
}

/** ใส่คนเข้าทีม หรือเปลี่ยนสิทธิ์ถ้ามีอยู่แล้ว (ใช้ทั้งตอนเพิ่มด้วยอีเมลและตอนรับคำเชิญ) */
async function upsertMember(
  c: SupabaseClient | null,
  email: string,
  role: AdminRole,
  by: string,
) {
  if (!c) {
    const m = mem.team.find((m) => m.email === email);
    if (m) m.role = role;
    else
      mem.team.push({
        email,
        role,
        addedBy: by,
        createdAt: new Date().toISOString(),
      });
    return;
  }
  const { error } = await c
    .from("admin_members")
    .upsert({ email, role, added_by: by }, { onConflict: "email" });
  if (error)
    throw new Error(`admin_members: ${error.message} (รัน SQL ส่วน v7 แล้วหรือยัง)`);
}

/** เพิ่มคนเข้าทีม — บันทึกลง admin_access_log ด้วย เพราะการให้สิทธิ์เห็นข้อมูลทุกครอบครัวต้องตรวจย้อนได้ */
export async function adminTeamAdd(
  admin: Admin,
  email: string,
  role: AdminRole = "admin",
): Promise<"added" | "exists"> {
  const c = adminDb(admin);
  if ((await teamRole(email)) !== null) return "exists";
  await upsertMember(c, email, role, admin.email);
  await logAccess(
    admin,
    null,
    `เพิ่ม ${email} เข้าทีมดูแลระบบ (${role === "owner" ? "เจ้าของ" : "แอดมิน"})`,
  );
  return "added";
}

/**
 * จำนวนเจ้าของที่จะเหลือ — ห้ามให้เหลือ 0 ไม่งั้นไม่มีใครจัดการทีมได้อีก
 * นับคนใน ADMIN_EMAILS ด้วย เพราะเขาเป็นเจ้าของถาวร
 */
async function ownersLeftWithout(
  admin: Admin,
  email: string,
  envOwners: string[],
): Promise<number> {
  const db = (await adminTeamList(admin))
    .filter((m) => m.role === "owner" && m.email !== email)
    .map((m) => m.email);
  return new Set([...envOwners, ...db].filter((e) => e !== email)).size;
}

export async function adminTeamSetRole(
  admin: Admin,
  email: string,
  role: AdminRole,
  envOwners: string[],
): Promise<void> {
  const c = adminDb(admin);
  if ((await teamRole(email)) === null) throw new Error("ไม่พบคนนี้ในทีม");
  if (
    role === "admin" &&
    (await ownersLeftWithout(admin, email, envOwners)) === 0
  ) {
    throw new Error("ต้องมีเจ้าของเหลืออย่างน้อย 1 คน");
  }
  await upsertMember(c, email, role, admin.email);
  await logAccess(
    admin,
    null,
    `เปลี่ยนสิทธิ์ ${email} เป็น${role === "owner" ? "เจ้าของ" : "แอดมิน"}`,
  );
}

export async function adminTeamRemove(
  admin: Admin,
  email: string,
  envOwners: string[],
): Promise<void> {
  const c = adminDb(admin);
  if ((await ownersLeftWithout(admin, email, envOwners)) === 0) {
    throw new Error("ต้องมีเจ้าของเหลืออย่างน้อย 1 คน");
  }
  if (!c) mem.team = mem.team.filter((m) => m.email !== email);
  else {
    const { error } = await c.from("admin_members").delete().eq("email", email);
    if (error) throw new Error(error.message);
  }
  await logAccess(admin, null, `เอา ${email} ออกจากทีมดูแลระบบ`);
}

/* ── ลิงก์เชิญ ──
 * token สุ่ม 32 byte ส่งให้คนรับทาง LINE · ฐานข้อมูลเก็บแค่ sha256 ของมัน
 * ใครได้สำเนาฐานข้อมูลไปก็เอา hash มาใช้เป็นลิงก์ไม่ได้
 * ใช้ได้ครั้งเดียว หมดอายุ 7 วัน ยกเลิกได้
 */

const INVITE_DAYS = 7;
const sha256 = async (t: string) =>
  Buffer.from(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)),
  ).toString("hex");

export async function adminInviteCreate(
  admin: Admin,
  role: AdminRole,
): Promise<string> {
  const token = Buffer.from(
    crypto.getRandomValues(new Uint8Array(32)),
  ).toString("base64url");
  const tokenHash = await sha256(token);
  const expiresAt = new Date(
    Date.now() + INVITE_DAYS * 86400_000,
  ).toISOString();
  const c = adminDb(admin);
  if (!c) {
    mem.invites.push({
      id: rid(),
      tokenHash,
      role,
      createdBy: admin.email,
      createdAt: new Date().toISOString(),
      expiresAt,
    });
  } else {
    const { error } = await c.from("admin_invites").insert({
      token_hash: tokenHash,
      role,
      created_by: admin.email,
      expires_at: expiresAt,
    });
    if (error)
      throw new Error(
        `admin_invites: ${error.message} (รัน SQL ส่วน v7 แล้วหรือยัง)`,
      );
  }
  await logAccess(
    admin,
    null,
    `สร้างลิงก์เชิญเข้าทีม (${role === "owner" ? "เจ้าของ" : "แอดมิน"})`,
  );
  return token;
}

/** ลิงก์ที่ยังไม่ถูกใช้และยังไม่หมดอายุ — ไม่ส่ง hash ออกไป */
export async function adminInviteList(admin: Admin): Promise<AdminInvite[]> {
  const now = new Date().toISOString();
  const c = adminDb(admin);
  if (!c) {
    return mem.invites
      .filter((i) => !i.usedBy && i.expiresAt > now)
      .map(({ id, role, createdBy, createdAt, expiresAt }) => ({
        id,
        role,
        createdBy,
        createdAt,
        expiresAt,
      }));
  }
  const { data, error } = await c
    .from("admin_invites")
    .select("id, role, created_by, created_at, expires_at")
    .is("used_at", null)
    .gt("expires_at", now)
    .order("created_at", { ascending: false });
  if (error)
    throw new Error(`admin_invites: ${error.message} (รัน SQL ส่วน v7 แล้วหรือยัง)`);
  return (data ?? []).map((d) => ({
    id: d.id,
    role: d.role,
    createdBy: d.created_by,
    createdAt: d.created_at,
    expiresAt: d.expires_at,
  }));
}

export async function adminInviteRevoke(
  admin: Admin,
  id: string,
): Promise<void> {
  const c = adminDb(admin);
  if (!c) mem.invites = mem.invites.filter((i) => i.id !== id);
  else {
    const { error } = await c
      .from("admin_invites")
      .delete()
      .eq("id", id)
      .is("used_at", null);
    if (error) throw new Error(error.message);
  }
  await logAccess(admin, null, "ยกเลิกลิงก์เชิญเข้าทีม");
}

/** ดูคำเชิญโดยยังไม่รับ — ให้คนที่ถือลิงก์รู้ว่าใครเชิญและได้สิทธิ์อะไรก่อนกด · null = ใช้ไม่ได้แล้ว */
export async function peekInvite(
  token: string,
): Promise<{ role: AdminRole; createdBy: string } | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const tokenHash = await sha256(token);
  const now = new Date().toISOString();
  if (!hasSupabase()) {
    const inv = mem.invites.find(
      (i) => i.tokenHash === tokenHash && !i.usedBy && i.expiresAt > now,
    );
    return inv ? { role: inv.role, createdBy: inv.createdBy } : null;
  }
  const c = supabaseAdmin();
  if (!c) throw new Error("เซิร์ฟเวอร์ยังไม่ได้ตั้ง SUPABASE_SERVICE_ROLE_KEY");
  const { data, error } = await c
    .from("admin_invites")
    .select("role, created_by")
    .eq("token_hash", tokenHash)
    .is("used_at", null)
    .gt("expires_at", now)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { role: data.role, createdBy: data.created_by } : null;
}

/**
 * รับคำเชิญ — คนรับยังไม่ใช่แอดมิน จึงไม่มี Admin ให้ส่ง ใช้ service client ตรง ๆ
 * "ใช้ได้ครั้งเดียว" ทำด้วย update แบบมีเงื่อนไข (used_at is null และยังไม่หมดอายุ) ในคำสั่งเดียว
 * สองคนกดพร้อมกัน ฐานข้อมูลจะให้ผ่านแค่คนเดียว
 */
export async function acceptInvite(
  token: string,
  email: string,
): Promise<AdminRole | "invalid"> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return "invalid";
  const tokenHash = await sha256(token);
  const now = new Date().toISOString();

  if (!hasSupabase()) {
    const inv = mem.invites.find(
      (i) => i.tokenHash === tokenHash && !i.usedBy && i.expiresAt > now,
    );
    if (!inv) return "invalid";
    inv.usedBy = email;
    await upsertMember(null, email, inv.role, `ลิงก์เชิญจาก ${inv.createdBy}`);
    mem.accessLog.push({
      id: rid(),
      adminEmail: email,
      sessionId: null,
      viewed: `รับคำเชิญเข้าทีม (${inv.role}) จาก ${inv.createdBy}`,
      createdAt: now,
    });
    return inv.role;
  }

  const c = supabaseAdmin();
  if (!c) throw new Error("เซิร์ฟเวอร์ยังไม่ได้ตั้ง SUPABASE_SERVICE_ROLE_KEY");
  const { data, error } = await c
    .from("admin_invites")
    .update({ used_at: now, used_by: email })
    .eq("token_hash", tokenHash)
    .is("used_at", null)
    .gt("expires_at", now)
    .select("role, created_by")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return "invalid";
  // ถ้าเป็นทีมอยู่แล้ว ห้ามลดสิทธิ์จากเจ้าของเหลือแอดมินด้วยลิงก์
  const current = await teamRole(email);
  const role: AdminRole = current === "owner" ? "owner" : data.role;
  await upsertMember(c, email, role, `ลิงก์เชิญจาก ${data.created_by}`);
  await c.from("admin_access_log").insert({
    admin_email: email,
    session_id: null,
    viewed: `รับคำเชิญเข้าทีม (${role}) จาก ${data.created_by}`,
  });
  return role;
}

/** ทำเครื่องหมายอ่านแล้วทุกข้อความในครั้งเดียว */
export async function adminMarkAllFeedback(admin: Admin): Promise<void> {
  const c = adminDb(admin);
  if (!c) {
    for (const f of mem.feedback) f.read = true;
    return;
  }
  const { error } = await c
    .from("feedback")
    .update({ read: true })
    .eq("read", false);
  if (error) throw new Error(error.message);
}

/* ═══════════════════════ ตั้งค่าเว็บ (แก้จากหน้า /admin/settings) ═══════════════════════ */

/**
 * แปลงสิ่งที่แอดมินพิมพ์ให้เป็นลิงก์ที่กดได้ — ให้พิมพ์แค่ "@laowai" หรืออีเมลก็พอ ไม่ต้องรู้รูปแบบลิงก์ LINE
 * คืน null = รูปแบบไม่ถูก · "" = ลบ (ซ่อนปุ่มติดต่อ)
 */
export function normalizeContact(input: string): string | null {
  const v = input.trim();
  if (!v) return "";
  if (v.length > 300) return null;
  if (/^https:\/\/\S+$/i.test(v)) return v;
  if (/^mailto:\S+@\S+$/i.test(v)) return v;
  if (isEmail(v.toLowerCase())) return `mailto:${v.toLowerCase()}`;
  if (/^@?[a-z0-9._-]{3,30}$/i.test(v))
    return `https://line.me/R/ti/p/${v.startsWith("@") ? v : `@${v}`}`;
  const digits = v.replace(/[\s-]/g, "");
  if (/^\+?\d{9,12}$/.test(digits)) return `tel:${digits}`;
  return null;
}

/**
 * ลิงก์ติดต่อทีมที่หน้าแรก/หน้า login ใช้ — คนทั่วไปอ่านได้ แต่อ่านผ่าน service role ฝั่ง server เท่านั้น
 * ตารางยังไม่มี (ยังไม่รัน SQL v6) หรือไม่มี service key → คืน "" แล้วปุ่มติดต่อจะซ่อน ไม่ทำหน้าแรกพัง
 */
export async function getContactUrl(): Promise<string> {
  if (!hasSupabase()) return mem.contactUrl;
  const c = supabaseAdmin();
  if (!c) return "";
  const { data } = await c
    .from("site_settings")
    .select("value")
    .eq("key", "contact_url")
    .abortSignal(AbortSignal.timeout(3000))
    .maybeSingle();
  return (data?.value as string | undefined) ?? "";
}

export async function adminSetContactUrl(
  admin: Admin,
  url: string,
): Promise<void> {
  const c = adminDb(admin);
  if (!c) mem.contactUrl = url;
  else {
    const { error } = await c.from("site_settings").upsert({
      key: "contact_url",
      value: url,
      updated_by: admin.email,
      updated_at: new Date().toISOString(),
    });
    if (error)
      throw new Error(
        `site_settings: ${error.message} (รัน SQL ส่วน v6 ใน supabase/schema.sql แล้วหรือยัง)`,
      );
  }
  await logAccess(admin, null, url ? `ตั้งลิงก์ติดต่อทีมเป็น ${url}` : "ลบลิงก์ติดต่อทีม");
}

/* ── โปรไฟล์ของผู้ใช้เอง ──
 * เก็บใน user_metadata ของ Supabase Auth ไม่ต้องมีตารางใหม่
 * ⚠️ ใช้คีย์ display_name / photo_url แยกจาก full_name / avatar_url
 *    เพราะ Supabase เขียนทับสองคีย์หลังด้วยข้อมูลจาก Google ทุกครั้งที่ล็อกอิน ชื่อที่ผู้ใช้ตั้งจะหายเงียบ ๆ
 */

export const AVATAR_BUCKET = "avatars";
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export async function myProfile(): Promise<Profile | null> {
  const u = await currentUser();
  if (!u?.email) return null;
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
  const local = hasSupabase() ? {} : (mem.profiles[u.email] ?? {});
  const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  return {
    email: u.email,
    name:
      local.name ??
      str(meta.display_name) ??
      str(meta.full_name) ??
      u.email.split("@")[0],
    avatar: local.avatar ?? str(meta.photo_url) ?? str(meta.avatar_url) ?? null,
    speaker: local.speaker ?? str(meta.speaker),
  };
}

/**
 * แก้ชื่อ/รูปของตัวเอง — แก้ได้เฉพาะของคนที่ล็อกอินอยู่ ไม่มีพารามิเตอร์ระบุผู้ใช้ จึงแก้ของคนอื่นไม่ได้
 * photo ต้องผ่านการตรวจชนิดไฟล์จาก byte จริงมาแล้ว (ดู sniffImage ใน /api/account)
 */
export async function updateMyProfile(input: {
  name?: string;
  photo?: ImageBytes;
  removePhoto?: boolean;
  speaker?: string;
}): Promise<Profile> {
  const u = await currentUser();
  if (!u?.email) throw new Error("ต้องเข้าสู่ระบบก่อน");

  if (!hasSupabase()) {
    const p = (mem.profiles[u.email] ??= {});
    if (input.name !== undefined) p.name = input.name;
    if (input.speaker !== undefined) p.speaker = input.speaker;
    if (input.removePhoto) p.avatar = "";
    if (input.photo)
      p.avatar = `data:${input.photo.type};base64,${Buffer.from(input.photo.bytes).toString("base64")}`;
    return (await myProfile())!;
  }

  const data: Record<string, string> = {};
  if (input.name !== undefined) data.display_name = input.name;
  if (input.speaker !== undefined) data.speaker = input.speaker;
  if (input.removePhoto) data.photo_url = "";

  if (input.photo) {
    const svc = supabaseAdmin();
    if (!svc)
      throw new Error(
        "เซิร์ฟเวอร์ยังไม่ได้ตั้ง SUPABASE_SERVICE_ROLE_KEY จึงอัปโหลดรูปไม่ได้",
      );
    // ชื่อไฟล์สุ่มใต้โฟลเดอร์ของ user.id เดาไม่ได้ และไม่ทับรูปของคนอื่น
    const ext = input.photo.type.split("/")[1];
    const path = `${u.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await svc.storage
      .from(AVATAR_BUCKET)
      .upload(path, input.photo.bytes, {
        contentType: input.photo.type,
        upsert: false,
      });
    if (error)
      throw new Error(
        `อัปโหลดรูปไม่สำเร็จ: ${error.message} (รัน SQL ส่วน v7 แล้วหรือยัง)`,
      );
    data.photo_url = svc.storage
      .from(AVATAR_BUCKET)
      .getPublicUrl(path).data.publicUrl;
    // ลบรูปเก่าของคนนี้ทิ้ง ไม่เก็บค้างไว้ในที่สาธารณะ
    const { data: old } = await svc.storage.from(AVATAR_BUCKET).list(u.id);
    const stale = (old ?? [])
      .map((f) => `${u.id}/${f.name}`)
      .filter((p) => p !== path);
    if (stale.length) await svc.storage.from(AVATAR_BUCKET).remove(stale);
  }

  const client = await sb();
  const { error } = await client!.auth.updateUser({ data });
  if (error) throw new Error(error.message);
  return (await myProfile())!;
}
