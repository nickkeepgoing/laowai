/** ตรวจโครงของหนังสือ: หนึ่งเสียงหนึ่งหัวเรื่อง รูปอยู่ถูกย่อหน้า บทเรียงตามชีวิต คำเปิดบทเป็นคำที่ตรวจแล้ว — รันด้วย npm run check */
import assert from "node:assert/strict";
import { buildBook, mmss, shortId } from "../lib/book.ts";
import { glue, glueEnd } from "../lib/thai.ts";
import type { SharedBook } from "../lib/store.ts";
import type { Photo } from "../lib/types.ts";

const claim = (id: string, i: number, quote = `ประโยคที่ท่านพูดจริงลำดับที่ ${i}`, verified = true) => ({ id, topic: "t", text: quote, quote, startMs: i * 1000, endMs: i * 1000 + 900, verified });
const clip = (id: string, claims: ReturnType<typeof claim>[]) =>
  ({ id, sessionId: "s", question: `ถาม ${id}`, audioUrl: `/${id}.webm`, durationMs: 60_000, claims, createdAt: "2026-01-02T00:00:00Z" }) as unknown as SharedBook["clips"][number];
const para = (id: string, ...claimIds: string[]) => ({ id, text: id, claimIds, flags: [] });
const pic = (id: string, clipId: string | null, claimId: string | null) => ({ id, sessionId: "s", clipId, claimId, url: `/${id}.jpg`, caption: "", w: 4, h: 3, createdAt: "" }) as Photo;

const shared = {
  whole: true,
  session: { id: "s", elderName: "ยาย", relation: "ยาย" },
  chapters: [
    { id: "last", sessionId: "s", title: "คำสอน", approved: true, shareToken: "x", paragraphs: [para("w1", "b2")] },
    { id: "first", sessionId: "s", title: "วัยเด็ก", approved: true, shareToken: "y", quoteId: "a2", paragraphs: [para("p1", "a1"), para("p2", "a2"), para("p3", "b1"), para("p4", "a3")] },
  ],
  clips: [clip("A", [claim("a1", 1), claim("a2", 2, "คำที่ครอบครัวเลือกไว้เปิดบท"), claim("a3", 3)]), clip("B", [claim("b1", 1, "ยาวกว่าทุกประโยคแต่ตรวจไม่ผ่านจึงห้ามใช้", false), claim("b2", 2)])],
  photos: [pic("cover", null, null), pic("mid", "A", "a2"), pic("orphan", "B", "gone")],
} as unknown as SharedBook;
const topics = [{ id: "childhood", title: "วัยเด็ก" }, { id: "wisdom", title: "คำสอน" }];
const book = buildBook(shared, topics);
/** ตัดตัวเชื่อมที่มองไม่เห็นออก (lib/thai.ts) */
const bare = (t = "") => t.replaceAll("\u2060", "");

assert.deepEqual(book.chapters.map((c) => c.id), ["first", "last"], "วัยเด็กมาก่อน คำสอนปิดเล่ม");
const [c1, c2] = book.chapters;
assert.deepEqual(c1.stories.map((s) => [s.clipId, s.lines.length, s.again]), [["A", 2, false], ["B", 1, false], ["A", 1, true]], "ย่อหน้าติดกันจากเสียงเดียวกันรวมเป็นเรื่องเดียว กลับมาเล่าต่อไม่ขึ้นหัวซ้ำ");
assert.equal(c1.stories[0].lines[1].startMs, 2000);
assert.equal(bare(c1.quote?.text), "คำที่ครอบครัวเลือกไว้เปิดบท");
assert.equal(buildBook({ ...shared, chapters: [{ ...shared.chapters[1], quoteId: "b1" }] } as SharedBook, topics).chapters[0].quote?.text.includes("ตรวจไม่ผ่าน"), false, "ถ้อยคำที่ตรวจไม่ผ่านห้ามขึ้นหน้าเปิดบท");
assert.equal(book.cover?.id, "cover");
assert.deepEqual(c1.stories[0].lines[1].photos.map((p) => p.id), ["mid"], "รูปอยู่ใต้ย่อหน้าที่ใช้ถ้อยคำนั้น");
assert.deepEqual(book.chapters.flatMap((c) => c.stories.flatMap((s) => s.lines.flatMap((l) => l.photos.map((p) => p.id)))), ["mid", "orphan"], "รูปไม่หายและไม่ซ้ำสองบท");
assert.equal(c2.stories[0].lines[0].photos.length, 0);

assert.equal(glue("เด็ก ๆ"), "เด็ก\u00a0ๆ");
for (const t of ["ต้องเตรียม", "เทศกาลและประเพณี", "การ์ดความสัมพันธ์", "ไหม้ไหมคะ คะแนน"]) assert.equal(bare(glue(t)), t);
assert.equal(glue("และประเพณี"), "และ\u2060ประเพณี");
assert.equal(glue("การ์ด"), "การ์ด", "ห้ามแทรกกลางพยัญชนะกับการันต์");
assert.equal(glue("ไหนคะ"), "ไหน\u2060คะ");
const end = glueEnd("เครื่องของผู้ให้บริการเหล่านี้อาจอยู่นอกประเทศไทย");
assert.equal(bare(end), "เครื่องของผู้ให้บริการเหล่านี้อาจอยู่นอกประเทศไทย");
assert.ok(end.endsWith("นอก\u2060ประเทศไทย") && end.includes("อาจ"), "มัดคำท้ายโดยไม่แทรกกลางคำ");
assert.equal(mmss(59_600), "1:00");
assert.equal(shortId("0b9a6c1e-1111-2222-3333-444455556666"), "0b9a6c1e");
console.log("✅ หนังสือจัดเรื่อง รูป และคำเปิดบทถูกต้อง");
