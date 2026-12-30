/** ตรวจว่า "งานถัดไป" พาครอบครัวไปถูกขั้น และบทหนึ่งมีเรื่องของหัวข้อเดียว — รันด้วย npm run check */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Chapter, Clip, Session, Topic } from "../lib/types.ts";
import { cleanTitle, clipsForTopic, nextStep, ownTopic } from "../lib/journey.ts";

const topics: Topic[] = JSON.parse(readFileSync("data/questions.json", "utf8"));
const [A, B] = topics;
const s = { id: "s", elderName: "ยาย", relation: "ยาย", topic: A.id } as Session;
const clip = (id: string, question: string, claims = 1) =>
  ({ id, sessionId: "s", question, claims: claims ? [{ id: `${id}-c` }] : [] }) as unknown as Clip;
const chap = (title: string, clips: string[], approved: boolean) =>
  ({ id: `ch-${title}`, sessionId: "s", title, approved, shareToken: "tok", paragraphs: [{ claimIds: clips.map((c) => `${c}-c`) }] }) as unknown as Chapter;
const a = (i: number) => clip(`a${i}`, A.questions[i].text);
const b0 = clip("b0", B.questions[0].text);

const at = (clips: Clip[], chapters: Chapter[] = []) => nextStep(s, clips, chapters, topics);
assert.equal(at([]).cta, "เริ่มอัดเสียง");
assert.equal(at([a(0)]).cta, "เล่าต่อ");
assert.match(at([a(0), a(1), a(2)]).href, /#compose$/);
assert.match(at([b0]).href, new RegExp(`topic=${B.id}`), "ทำต่อในหัวข้อที่คุยล่าสุด");
assert.equal(at([a(0)], [chap(A.title, ["a0"], false)]).at, 2, "มีบทค้าง ต้องไปตรวจก่อน");
assert.equal(at([a(0)], [chap(A.title, ["a0"], true)]).at, 4);
assert.equal(at([a(0), clip("x", "?", 0)], [chap(A.title, ["a0"], true)]).at, 4, "คลิปที่จับใจความไม่ได้ ไม่นับว่าค้าง");
assert.equal(at([a(0), b0], [chap(A.title, ["a0"], true)]).at, 1, "มีเรื่องใหม่หลังได้หนังสือ");
// คลิปของบ้านอื่นต้องไม่ปน
assert.equal(at([{ ...a(0), sessionId: "other" }]).cta, "เริ่มอัดเสียง");

const free = clip("free", "คำถามที่ AI เสนอ");
const ids = (title: string, cs: Clip[], ch: Chapter[] = []) => clipsForTopic(cs, title, topics, ch).map((c) => c.id);
assert.deepEqual(ids(B.title, [a(0), b0, free]), ["b0", "free"]);
assert.deepEqual(ids(B.title, [a(0), b0, free], [chap(A.title, ["a0", "free"], true)]), ["b0"], "ลงบทอื่นแล้ว ไม่ลงซ้ำ");
assert.deepEqual(ids(A.title, [a(0), free], [chap(A.title, ["a0", "free"], false)]), ["a0", "free"], "เรียบเรียงใหม่ได้ครบ");

// เรื่องที่ตั้งชื่อเอง: เชื่อชื่อเรื่องที่บันทึกมากับคลิป ไม่เดาจากข้อความคำถาม
const own = { ...clip("own", A.questions[0].text), topic: "ตอนบวช" };
assert.deepEqual(ids("ตอนบวช", [a(0), own]), ["own"]);
assert.deepEqual(ids(A.title, [a(0), own]), ["a0"]);
assert.match(at([own]).href, /\?title=/, "ทำต่อในเรื่องที่ตั้งเอง");
assert.equal(ownTopic(A.title, topics).id, A.id, "ชื่อซ้ำกับหัวข้อที่มี ใช้หัวข้อนั้น");
assert.equal(ownTopic("ตอนบวช", topics).id, "own");
assert.equal(cleanTitle("  <b>ตอน\nบวช</b> "), "b ตอน บวช /b");
assert.equal(cleanTitle("   "), undefined);
assert.equal(cleanTitle("ก".repeat(99))?.length, 60);
console.log("✅ เส้นทางผู้ใช้ถูกต้องทุกกรณี");

// ทุกหัวข้อต้องมีภาพที่วาดเอง ไม่งั้นจะตกไปใช้กรอบคำพูดเหมือนกันหมด
const art = readFileSync("components/TopicIcon.tsx", "utf8");
for (const t of topics) assert.match(art, new RegExp(`^  ${t.id}: \\(`, "m"), `หัวข้อ ${t.id} ยังไม่มีภาพใน TopicIcon`);
