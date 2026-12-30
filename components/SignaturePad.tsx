"use client";

/**
 * ช่องเซ็นชื่อด้วยนิ้ว ปากกา หรือเมาส์ — คืนรูป PNG ทุกครั้งที่ยกนิ้ว · null = ยังไม่ได้เซ็น
 * จุดเดียวหรือขีดสั้น ๆ ไม่นับเป็นลายเซ็น กันนิ้วไปโดนตอนเลื่อนจอ
 */

import { useRef, useState } from "react";
import { Eraser } from "lucide-react";

const MIN_INK = 80;

export default function SignaturePad({ label, onChange }: { label: string; onChange: (png: Blob | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);
  const ink = useRef(0);
  const [drawn, setDrawn] = useState(false);

  /**
   * ขนาดจริงของผืนวาดต้องเท่าความละเอียดจอ ไม่งั้นเส้นแตกและตำแหน่งนิ้วเพี้ยน
   * วัดตอนเริ่มเซ็น ไม่ใช่ตอนโหลด เพราะตอนนั้นหน้าต่างยังปิดอยู่ ขนาดเป็น 0
   */
  function reset() {
    const c = ref.current!;
    const k = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * k;
    c.height = c.offsetHeight * k;
    const g = c.getContext("2d")!;
    g.scale(k, k);
    g.lineWidth = 2.6;
    g.lineCap = g.lineJoin = "round";
    g.strokeStyle = "#1a2539";
    ink.current = 0;
  }
  function clear() {
    reset();
    setDrawn(false);
    onChange(null);
  }

  const at = (e: React.PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  return (
    <div className="relative rounded-2xl border-2 border-dashed border-paper-400 bg-white">
      <canvas
        ref={ref}
        role="img"
        aria-label={label}
        className="block h-44 w-full cursor-crosshair touch-none rounded-2xl"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          if (!drawn) reset();
          last.current = at(e);
          setDrawn(true);
        }}
        onPointerMove={(e) => {
          if (!last.current) return;
          const p = at(e);
          const g = ref.current!.getContext("2d")!;
          g.beginPath();
          g.moveTo(...last.current);
          g.lineTo(...p);
          g.stroke();
          ink.current += Math.hypot(p[0] - last.current[0], p[1] - last.current[1]);
          last.current = p;
        }}
        onPointerCancel={() => (last.current = null)}
        onPointerUp={() => {
          last.current = null;
          if (ink.current >= MIN_INK) ref.current!.toBlob(onChange, "image/png");
        }}
      />
      <span aria-hidden className="pointer-events-none absolute inset-x-8 bottom-11 border-b border-paper-400" />
      {drawn ? (
        <button
          type="button"
          onClick={clear}
          className="absolute right-1.5 bottom-0 inline-flex min-h-11 items-center gap-1.5 px-3 text-earth-700 hover:text-earth-900"
        >
          <Eraser size={16} /> เซ็นใหม่
        </button>
      ) : (
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-2.5 text-center text-earth-500">
          {label}
        </span>
      )}
    </div>
  );
}
