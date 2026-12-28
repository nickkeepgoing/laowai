/**
 * จำกัดความถี่แบบนับในหน่วยความจำ ต่อ key ต่อช่วงเวลา
 *
 * ponytail: นับแยกต่อ instance ของ serverless — คนยิงถี่จริง ๆ อาจได้โควตาคูณจำนวน instance
 * พอสำหรับกันกดรัว/สคริปต์ง่าย ๆ ถ้าโดนยิงจริงจังค่อยย้ายไป Upstash/Redis หรือ Vercel WAF
 */
const buckets = new Map<string, { n: number; reset: number }>();

/** true = ยังไม่เกินโควตา (และนับครั้งนี้แล้ว) · false = เกิน ให้ตอบ 429 */
export function hit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    if (buckets.size > 10_000) buckets.clear();
    buckets.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  return ++b.n <= limit;
}
