/**
 * โหลด mock data สำหรับ:
 * 1. ให้สาย Face (ศิลป) build หน้าจอได้ทันทีโดยไม่ต้องรอ API
 * 2. Demo mode (?demo=1) ตอน pitch — ถ้าเน็ตหรือ Gemini ล่ม ยัง demo ครบเส้นทางได้
 *
 * ⚠️ ข้อมูลชุดนี้มีรูปร่างเหมือนของจริง 100% แต่เสียงเป็นไฟล์ placeholder
 * พอได้เสียงจริงของปู่ย่าตายายแล้ว นิคจะรัน pipeline จริงแล้ว regenerate ทับ
 */

import type { SharedBook } from "./store";
import type { Chapter, Clip, Photo, Session, Topic } from "./types";

import sessionJson from "@/data/demo/session.json";
import clipsJson from "@/data/demo/clips.json";
import chapterJson from "@/data/demo/chapter.json";
import questionsJson from "@/data/questions.json";

export const demoSession = sessionJson as Session;
export const demoClips = clipsJson as Clip[];
export const demoChapter = chapterJson as Chapter;
export const topics = questionsJson as Topic[];

/**
 * ⚠️ เปลี่ยนเป็น false เมื่อทับ public/demo/*.mp3 ด้วยเสียงจริงที่ได้รับความยินยอมแล้ว
 * ระหว่างนี้ห้ามบอกผู้ใช้ว่าไฟล์ตัวอย่างคือ "เสียงจริง" เพราะจุดขายของเราคือความจริง
 */
export const PLACEHOLDER_AUDIO = true;

/**
 * หนังสือตัวอย่างหลังครอบครัวตรวจแล้ว
 * chapter.json ต้องมีประโยคที่ AI เขียนเกินไว้โชว์หน้าตรวจ (scripts/check-demo.ts บังคับ)
 * แต่เล่มที่ "ยืนยันแล้ว" ต้องไม่มี ไม่งั้นหน้าแรกบอกว่าตัดออก แต่หนังสือยังพิมพ์ประโยคนั้นอยู่
 */
const clean = demoChapter.paragraphs.map((p) => (p.flags.length ? { ...p, text: p.text.split(" และเป็นช่วงเวลา")[0], flags: [] } : p));
const part = (id: string, title: string, from: number, to: number, quoteId: string): Chapter => ({
  ...demoChapter,
  id,
  title,
  quoteId,
  approved: true,
  paragraphs: clean.slice(from, to),
});
/** ภาพประกอบจาก public/img ไม่ใช่รูปของผู้ใช้จริง หน้าท้ายเล่มบอกไว้ */
const pic = (id: string, file: string, w: number, h: number, caption = "", clipId: string | null = null, claimId: string | null = null): Photo => ({
  id, clipId, claimId, caption, w, h, url: `/img/${file}`, sessionId: demoSession.id, createdAt: demoSession.createdAt,
});

export const demoShared: SharedBook = {
  whole: true,
  session: {
    id: demoSession.id,
    elderName: demoSession.elderName,
    relation: demoSession.relation,
    bookNote: "ทุกครั้งที่กลับบ้าน ผมจะถามยายหนึ่งเรื่อง แล้ววางมือถือไว้ข้างตัว เล่มนี้คือสิ่งที่ยายเล่า อยากให้หลานรุ่นต่อไปได้ยินเสียงยายเหมือนที่ผมได้ยิน",
    bookBy: "นิค หลานยาย",
  },
  chapters: [
    part("demo-ch-1", "วัยเด็กริมคลองบางปะกง", 0, 6, "c3"),
    part("demo-ch-2", "ขนมกล้วยของแม่", 6, 8, "c12"),
    part("demo-ch-3", "สิ่งที่อยากฝากไว้", 8, 10, "c14"),
  ],
  clips: demoClips,
  photos: [
    pic("demo-cover", "wooden-house.webp", 900, 1200),
    pic("demo-boat", "floating-market.webp", 900, 1350, "เรือพายในคลอง แบบเดียวกับที่ยายนั่งไปโรงเรียน", "demo-clip-1", "c5"),
    pic("demo-album", "photo-album.webp", 1400, 934, "อัลบั้มที่ยายหยิบมาเปิดให้ดูทุกครั้ง", "demo-clip-3", "c14"),
  ],
};

/** claim ทั้งหมดจากทุกคลิปในหัวข้อนี้ รวมทั้งที่ตรวจไม่ผ่าน */
export const demoClaims = demoClips.flatMap((c) => c.claims);

export const getTopic = (id: string) => topics.find((t) => t.id === id) ?? null;

export const getDemoClip = (id: string) => demoClips.find((c) => c.id === id) ?? null;

/** เปิด demo mode ด้วย ?demo=1 บน URL ไหนก็ได้ */
export const isDemoMode = (searchParams: URLSearchParams | { demo?: string }) =>
  searchParams instanceof URLSearchParams
    ? searchParams.get("demo") === "1"
    : searchParams.demo === "1";
