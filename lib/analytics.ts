/**
 * ฟังก์ชันคำนวณของหน้าแอดมิน — ไม่แตะฐานข้อมูล ไม่แตะ request
 *
 * แยกจาก lib/store.ts เพราะใช้ได้ทั้งสองโหมดเหมือนกัน และย้ายไป D1 ได้โดยไม่ต้องแก้
 * ทุกฟังก์ชันรับข้อมูลที่ "ตัดเนื้อหาออกแล้ว" (AdminSnapshot) เท่านั้น
 */

import { TimeoutError } from "./env";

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
