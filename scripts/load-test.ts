/**
 * จำลองคนเปิดเว็บพร้อมกัน — npm run load -- http://localhost:3000 300
 *
 * แต่ละคนเปิด 4 หน้าต่อกันโดยเว้นจังหวะเหมือนคนจริง (รวมราว 30 วินาที)
 * วัดเฉพาะหน้าสาธารณะ ไม่แตะบัญชีหรือเรียก AI จึงไม่เสียเงินและไม่มีข้อมูลค้าง
 * ⚠️ ใช้กับเว็บของเราเองเท่านั้น
 */
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const users = Math.min(Number(process.argv[3]) || 300, 500);
const PAGES = ["/", "/book/demo-token-7f3a9c2e", "/clip/demo-token-7f3a9c2e", "/login"];

const ms: number[] = [];
const bad = new Map<string, number>();
const wait = (t: number) => new Promise((r) => setTimeout(r, t));

async function visitor() {
  await wait(Math.random() * 5000);
  for (const p of PAGES) {
    const t = performance.now();
    try {
      const r = await fetch(base + p, { signal: AbortSignal.timeout(20_000) });
      await r.text();
      ms.push(performance.now() - t);
      if (r.status !== 200) bad.set(`${p} ${r.status}`, (bad.get(`${p} ${r.status}`) ?? 0) + 1);
    } catch (e) {
      const k = `${p} ${e instanceof Error ? e.name : "error"}`;
      bad.set(k, (bad.get(k) ?? 0) + 1);
    }
    await wait(3000 + Math.random() * 5000);
  }
}

await Promise.all(Array.from({ length: users }, visitor));
ms.sort((a, b) => a - b);
const at = (q: number) => Math.round(ms[Math.min(ms.length - 1, Math.floor(ms.length * q))] ?? 0);
const failed = [...bad.values()].reduce((a, b) => a + b, 0);
console.log(`${users} คน · ${users * PAGES.length} ครั้ง · ล้ม ${failed} · กลาง ${at(0.5)} ms · ช้าสุด 5% ${at(0.95)} ms · ช้าสุด ${at(1)} ms`);
for (const [k, n] of bad) console.log(`  ✕ ${k} × ${n}`);
process.exit(failed ? 1 : 0);

// ให้ TypeScript มองเป็นโมดูล จึงใช้ await ระดับบนสุดได้
export {};
