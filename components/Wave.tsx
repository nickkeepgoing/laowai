"use client";

/**
 * "ลายเสียง" — รูปคลื่นจากเสียงจริงของท่านในช่วงเวลาหนึ่ง พิมพ์ลงกระดาษได้
 * ไม่ใช่ลายตกแต่ง: ถอดเสียงไม่ได้ก็ไม่วาดอะไร ดีกว่าวาดคลื่นปลอมในเล่มที่ขายความจริง
 */

import { useEffect, useState } from "react";
import { bars, envelope } from "@/lib/envelope";

export type WaveOf = { audioUrl: string; startMs: number; endMs: number };

export default function Wave({ of, n = 72, className, style }: { of: WaveOf; n?: number; className?: string; style?: React.CSSProperties }) {
  const [b, setB] = useState<number[]>([]);
  useEffect(() => {
    let live = true;
    envelope(of.audioUrl)
      .then((e) => live && setB(bars(e, n, of.startMs, of.endMs)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [of.audioUrl, of.startMs, of.endMs, n]);
  return (
    <svg viewBox={`0 0 ${n * 5} 60`} aria-hidden className={className} style={{ display: "block", width: "100%", ...style }}>
      {b.map((v, i) => (
        <rect key={i} x={i * 5 + 1} y={30 - v * 29} width={3} height={v * 58} rx={1.5} fill="currentColor" />
      ))}
    </svg>
  );
}
