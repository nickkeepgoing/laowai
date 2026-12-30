/** ตรวจว่าคำถามที่คนพิมพ์จริงได้คำตอบที่ถูกเรื่อง และลิงก์ในคู่มือไปหน้าที่มีอยู่ — รันด้วย npm run check */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { findHelp, HELP } from "../lib/help.ts";

const cases: [string, string][] = [
  ["เริ่มใช้งานยังไงครับ", "start"],
  ["ไมค์ไม่ติดเลย", "mic"],
  ["อัดพลาดไปแล้วอัดใหม่ได้ไหม", "retake"],
  ["จะส่งให้พี่น้องในไลน์ยังไง", "share"],
  ["อยากลบเรื่องที่เล่าไปแล้ว", "delete"],
  ["เสียเงินไหม กี่บาท", "price"],
  ["ข้อมูลเราใครเห็นบ้าง", "privacy"],
  ["ล็อกอินไม่ได้", "login"],
  ["ลืมรหัสผ่านทำไง", "password"],
  ["ไม่รู้จะถามอะไรท่านดี", "ask"],
  ["อยากย้ายรูปในหน้าหนังสือ", "arrange"],
];
for (const [q, id] of cases) assert.equal(findHelp(q)?.id, id, q);
assert.equal(findHelp("asdf"), undefined);
assert.equal(new Set(HELP.map((h) => h.id)).size, HELP.length);
for (const h of HELP) {
  assert.equal(findHelp(h.q)?.id, h.id, `คำถามในคู่มือต้องเจอตัวเอง: ${h.q}`);
  const page = h.link && h.link.href.split("#")[0].replace(/^\/$/, "");
  if (page !== undefined) assert.ok(existsSync(`app${page}/page.tsx`), `ลิงก์ ${page} ไม่มีหน้า`);
}
console.log("✅ ผู้ช่วยตอบตรงเรื่องทุกข้อ");
