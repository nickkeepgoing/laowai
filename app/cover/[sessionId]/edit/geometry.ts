/** คณิตของการย่อขยายและแม่เหล็ก แยกไว้เพื่อให้ตรวจได้ (scripts/check-design.ts) */

export type Box = { x: number; y: number; w: number; h: number; r?: number };

/** เปลี่ยนขนาดเป็น w×h โดยขอบฝั่งตรงข้ามกับที่จับ (hx hy = -1 0 1) อยู่กับที่ แม้ชิ้นนั้นเอียงอยู่ */
export function anchor(b: Box, hx: number, hy: number, w: number, h: number): Box {
  const t = ((b.r ?? 0) * Math.PI) / 180;
  const sx = (hx * (w - b.w)) / 2;
  const sy = (hy * (h - b.h)) / 2;
  const cx = b.x + b.w / 2 + sx * Math.cos(t) - sy * Math.sin(t);
  const cy = b.y + b.h / 2 + sx * Math.sin(t) + sy * Math.cos(t);
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/** ลากมุมหรือขอบไปเท่าไร ได้กรอบใหม่ · keep = รักษาสัดส่วน */
export function resize(b: Box, hx: number, hy: number, dx: number, dy: number, keep: boolean, min = 14): Box {
  const t = ((b.r ?? 0) * Math.PI) / 180;
  const w = b.w + hx * (dx * Math.cos(t) + dy * Math.sin(t));
  const h = b.h + hy * (dy * Math.cos(t) - dx * Math.sin(t));
  if (keep) {
    const s = Math.max(w / b.w, h / b.h, min / Math.min(b.w, b.h));
    return anchor(b, hx, hy, b.w * s, b.h * s);
  }
  return anchor(b, hx, hy, hx ? Math.max(min, w) : b.w, hy ? Math.max(min, h) : b.h);
}

/** เส้นไหนอยู่ใกล้พอให้ดูดเข้าไป · d = ต้องขยับอีกเท่าไร */
export function pull(edges: number[], targets: number[], near: number): { d: number; at: number } | null {
  let best: { d: number; at: number } | null = null;
  for (const e of edges)
    for (const at of targets) {
      const d = at - e;
      if (Math.abs(d) <= near && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, at };
    }
  return best;
}
