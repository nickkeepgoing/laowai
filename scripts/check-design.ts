/** ตรวจเล่มที่จัดเอง: สิ่งที่เอาออกไม่ไปกับลิงก์ ของใหม่ไม่หาย ข้อมูลแปลกปลอมไม่ผ่าน ย่อขยายแล้วไม่เลื่อน — รันด้วย npm run check */
import assert from "node:assert/strict";
import { anchor, pull, resize } from "../app/cover/[sessionId]/edit/geometry.ts";
import { buildBook, everything, freshPart } from "../lib/book.ts";
import { cleanDesign, takenOut, type Design } from "../lib/design.ts";
import type { SharedBook } from "../lib/store.ts";

/* ── สิ่งที่เอาออก กับสิ่งที่เพิ่งมา ── */
const said = (id: string, quote: string) => ({ id, topic: "t", text: quote, quote, startMs: 0, endMs: 900, verified: true });
const clip = (id: string, c: ReturnType<typeof said>) => ({ id, sessionId: "s", question: `ถาม ${id}`, audioUrl: `/${id}.webm`, durationMs: 60_000, claims: [c], createdAt: "2026-01-02T00:00:00Z" });
const chapter = (id: string, ...claims: string[]) => ({ id, sessionId: "s", title: id, approved: true, shareToken: id, paragraphs: claims.map((c) => ({ id: `p-${c}`, text: `ย่อหน้า ${c}`, claimIds: [c], flags: [] })) });
const pic = (id: string, clipId: string | null, claimId: string | null) => ({ id, sessionId: "s", clipId, claimId, url: `/${id}.jpg`, caption: "", w: 4, h: 3, createdAt: "" });
const raw = (design: Design | null, extra = false) =>
  ({
    whole: true,
    design,
    session: { id: "s", elderName: "ยาย", relation: "ยาย" },
    chapters: [chapter("one", "a", "b"), ...(extra ? [chapter("two", "c")] : [])],
    clips: [clip("A", said("a", "คำที่ยังอยู่")), clip("B", said("b", "คำที่บ้านนี้ไม่อยากให้ใครเห็น")), clip("C", said("c", "คำที่มาใหม่"))],
    photos: [pic("cover", null, null), pic("secret", "A", "a"), pic("free", null, "free"), ...(extra ? [pic("late", "A", "a")] : [])],
  }) as unknown as SharedBook;

const whole = buildBook(raw(null), []);
const [a, b] = whole.chapters[0].stories.flatMap((s) => s.lines.map((l) => l.ref));
const text = (src: string, more = {}) => ({ id: src.replace(/\W/g, "-"), kind: "text", src, x: 0, y: 0, w: 100, h: 20, ...more });
const page = (...items: object[]) => ({ v: 1, pages: [{ id: "p1", bg: "paper", items }], known: everything(buildBook(raw({ v: 1, pages: [], known: [] }), [], { all: true })) });

// เหลือย่อหน้าเดียวกับรูปที่ใส่เพิ่ม · b ถูกลบ · รูป secret ถูกซ่อน
const design = cleanDesign(page(text(`line:${a}`), { id: "f", kind: "photo", photo: "free" }, { id: "h", kind: "photo", photo: "secret", hide: true }, { id: "n", kind: "text", text: "โน้ตที่ซ่อนไว้", hide: true }))!;
const out = takenOut(design);
assert.deepEqual([out(a), out(b), out("ph:secret"), out("ph:free"), out("ph:ไม่เคยเห็น")], [false, true, true, false, false]);

const shared = JSON.stringify(buildBook(raw(design), []));
for (const gone of ["ไม่อยากให้ใครเห็น", "ย่อหน้า b", "B.webm", "secret.jpg", "cover.jpg", "โน้ตที่ซ่อนไว้"]) assert.equal(shared.replaceAll("\u2060", "").includes(gone), false, `เอาออกแล้วต้องไม่อยู่ในลิงก์: ${gone}`);
assert.ok(shared.includes("A.webm") && shared.includes("free.jpg"));
const mine = JSON.stringify(buildBook(raw(design), [], { all: true }));
for (const back of ["B.webm", "secret.jpg", "โน้ตที่ซ่อนไว้"]) assert.ok(mine.includes(back), `เจ้าของต้องเอากลับมาได้: ${back}`);

assert.equal(freshPart(buildBook(raw(design), []), design), null, "ของที่เอาออกต้องไม่โผล่กลับมาเอง");
const fresh = freshPart(buildBook(raw(design, true), []), design)!;
assert.deepEqual(fresh.chapters.map((c) => c.id), ["one", "two"], "บทใหม่และรูปใหม่ต่อเข้าเล่มเอง");
assert.deepEqual(fresh.chapters[0].stories[0].lines.map((l) => [l.text, l.photos.map((p) => p.id)]), [["", ["late"]]], "รูปใหม่มาโดยย่อหน้าเดิมไม่ซ้ำ");

/* ── ข้อมูลจากเบราว์เซอร์ ── */
for (const bad of [null, "x", {}, { v: 2, pages: [] }, { v: 1, pages: [] }, { v: 1, pages: [{ id: "a b", items: [] }] }, { v: 1, pages: Array(161).fill({ id: "p", items: [] }) }, { v: 1, pages: [{ id: "p", items: Array(81).fill(text("name")) }] }]) assert.equal(cleanDesign(bad), null);
const [t, q, ...rest] = cleanDesign({
  v: 1,
  known: ["ok", "<script>", 5],
  pages: [
    {
      id: "p",
      bg: "constructor",
      items: [
        text(`line:${a}`, { text: "คำปลอมใส่ปากท่าน", color: "red;background:url(//evil)", size: 9e9, x: Number.NaN, onclick: "x" }),
        { id: "q", kind: "listen", clip: "A", w: 5, h: 5 },
        text("line:<img>"),
        { id: "i", kind: "iframe" },
        { id: "z", kind: "photo", photo: "../../etc" },
      ],
    },
  ],
})!.pages[0].items;
assert.deepEqual(rest, [], "ชนิดแปลกปลอมและรหัสผิดรูปถูกทิ้ง");
assert.ok(t.kind === "text" && t.text === "" && t.color === "#241d14" && t.size === 160 && t.x === 0 && !("onclick" in t), "พิมพ์คำใส่ปากท่านไม่ได้");
assert.deepEqual([q.w, q.h], [76, 76], "QR เล็กจนสแกนไม่ได้ต้องไม่ผ่าน");

/* ── ย่อขยาย ── */
const near = (x: number, y: number) => assert.ok(Math.abs(x - y) < 0.001, `${x} ≠ ${y}`);
/** มุมบนซ้ายจริงบนกระดาษของกล่องที่เอียง */
const corner = (o: { x: number; y: number; w: number; h: number }, r: number) => {
  const k = (r * Math.PI) / 180;
  return [o.x + o.w / 2 - (o.w / 2) * Math.cos(k) + (o.h / 2) * Math.sin(k), o.y + o.h / 2 - (o.w / 2) * Math.sin(k) - (o.h / 2) * Math.cos(k)];
};
for (const r of [0, 30, 90, -45]) {
  const box = { x: 100, y: 80, w: 200, h: 100, r };
  const was = corner(box, r);
  for (const now of [resize(box, 1, 1, 60, 45, false), resize(box, 1, 1, 60, 45, true), resize(box, 1, 1, -900, -900, true), anchor(box, 1, 1, 50, 400)]) corner(now, r).forEach((v, i) => near(v, was[i]));
}
const kept = resize({ x: 0, y: 0, w: 200, h: 100 }, 1, 1, 50, 0, true);
near(kept.w / kept.h, 2);
assert.deepEqual(pull([10, 50], [14, 51], 5), { d: 1, at: 51 }, "ดูดเข้าเส้นที่ใกล้ที่สุด");
assert.equal(pull([10], [30], 5), null);
console.log("✅ เล่มที่จัดเองเก็บครบ ไม่หลุด และไม่รับข้อมูลแปลกปลอม");
