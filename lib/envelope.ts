/**
 * รูปคลื่นของเสียงจริง — ถอดครั้งเดียวต่อไฟล์ ใช้ได้ทั้งแถบเล่นเสียงและ "ลายเสียง" ในหนังสือ
 * ใช้ตัวถอดเสียงของเบราว์เซอร์เอง · ถอดไม่ได้ (บาง codec) = โยน error ให้คนเรียกเลือกว่าจะแสดงอะไรแทน
 */

const PER_SEC = 50;

export type Envelope = { peaks: Float32Array; seconds: number };

const cache = new Map<string, Promise<Envelope>>();

export function envelope(src: string): Promise<Envelope> {
  let p = cache.get(src);
  if (!p) {
    p = load(src);
    cache.set(src, p);
    p.catch(() => cache.delete(src));
  }
  return p;
}

async function load(src: string): Promise<Envelope> {
  const audio = await decode(await (await fetch(src)).arrayBuffer());
  const d = audio.getChannelData(0);
  const per = audio.sampleRate / PER_SEC;
  const peaks = new Float32Array(Math.ceil(d.length / per));
  for (let i = 0; i < d.length; i++) {
    const k = Math.floor(i / per);
    const v = Math.abs(d[i]);
    if (v > peaks[k]) peaks[k] = v;
  }
  return { peaks, seconds: audio.duration };
}

async function decode(buf: ArrayBuffer): Promise<AudioBuffer> {
  try {
    // 8 kHz พอสำหรับวาดรูป และกินหน่วยความจำน้อยกว่าของจริงหกเท่า มือถือเก่าจึงไม่ค้าง
    return await new OfflineAudioContext(1, 1, 8000).decodeAudioData(buf.slice(0));
  } catch {
    const ctx = new AudioContext();
    try {
      return await ctx.decodeAudioData(buf);
    } finally {
      void ctx.close();
    }
  }
}

/** ความสูง 0–1 ของแท่ง n แท่ง ในช่วงเวลาที่ขอ เทียบกับจุดที่ดังที่สุดในช่วงนั้น */
export function bars(e: Envelope, n: number, fromMs = 0, toMs = e.seconds * 1000): number[] {
  const a = Math.max(0, Math.floor((fromMs / 1000) * PER_SEC));
  const b = Math.min(e.peaks.length, Math.max(a + n, Math.ceil((toMs / 1000) * PER_SEC)));
  const out = Array.from({ length: n }, (_, i) => {
    let max = 0;
    const end = Math.max(a + Math.floor(((i + 1) * (b - a)) / n), a + Math.floor((i * (b - a)) / n) + 1);
    for (let j = a + Math.floor((i * (b - a)) / n); j < end; j++) max = Math.max(max, e.peaks[j] || 0);
    return max;
  });
  const top = Math.max(...out, 0.01);
  return out.map((v) => Math.max(0.06, v / top));
}
