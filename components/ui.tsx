"use client";

/**
 * UI primitive — ออกแบบบนโทนกระดาษ สำหรับผู้ใช้ที่มีทั้งวัยทำงานและผู้สูงอายุ
 *
 * กติกาที่ยึดทั้งไฟล์:
 *   - ปุ่มสูงอย่างน้อย 44px (ขนาด lg = 56px) เพื่อให้นิ้วผู้สูงอายุกดไม่พลาด
 *   - ไม่ใช้สีเทาอ่อนบนพื้นขาวเป็นตัวหนังสือหลัก คอนทราสต์ต้องผ่าน
 *   - เงานุ่มแทนเส้นขอบแข็ง ให้ความรู้สึกเหมือนกระดาษซ้อนกัน
 */

import { useEffect, useRef } from "react";
import clsx from "clsx";
import { Phrases } from "./layout";

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger" | "quiet";
  size?: "sm" | "md" | "lg";
}) {
  return (
    <button
      {...rest}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-2xl font-medium transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
        // 44px คือเกณฑ์ขั้นต่ำที่หัวไฟล์นี้เขียนไว้เอง ของเดิม sm เป็น 40px จึงผิดกฎตัวเอง
        size === "sm" && "min-h-11 px-4 py-2 text-sm",
        size === "md" && "min-h-12 px-5 py-2.5",
        size === "lg" && "min-h-14 px-7 py-3.5 text-lg",
        // ทองในแอปของครอบครัว กรมท่าในหน้าแอดมิน (ดู .btn-warm ใน globals.css)
        variant === "primary" && "btn-warm",
        variant === "ghost" &&
          "border border-paper-400 bg-paper-50 text-earth-800 hover:border-gold-400 hover:bg-paper-100",
        variant === "danger" &&
          "border border-red-300 bg-red-50 text-red-700 hover:border-red-400 hover:bg-red-100",
        variant === "quiet" && "text-earth-500 hover:bg-paper-200 hover:text-earth-800",
        className
      )}
    />
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={clsx("card-soft rounded-3xl p-6", className)}>{children}</div>;
}

export function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-2.5 block text-lg font-semibold text-earth-900">{children}</span>
  );
}

export const inputClass =
  "w-full rounded-2xl border border-paper-400 bg-paper-50 px-4 py-3 text-earth-900 placeholder:text-earth-400 focus:border-gold-400 focus:outline-none focus:ring-4 focus:ring-gold-200/50";

/**
 * คลื่นเสียงที่วิ่งตามเสียงจริงขณะอัด — เสียงใหม่เข้าทางขวา เสียงเก่าไหลไปทางซ้าย แบบแอปอัดเสียงในมือถือ
 *
 * ไม่ใช่ของประดับ มันคือหลักฐานให้ทั้งท่านและหลานเห็นว่า "ไมค์ได้ยินอยู่"
 * วาดบน canvas เพราะเปลี่ยนตลอดเวลา ถ้าเป็น div หลายสิบอันมือถือรุ่นเก่าจะกระตุก
 */
export function LiveWave({ levels, live, className }: { levels: React.RefObject<number[]>; live: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext("2d")!;
    const css = getComputedStyle(c);
    const on = css.getPropertyValue("--color-gold-500");
    const off = css.getPropertyValue("--color-paper-400");
    let raf = 0;
    let seen = "";
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const k = window.devicePixelRatio || 1;
      const w = c.offsetWidth;
      const h = c.offsetHeight;
      const key = `${levels.current.length},${w},${h}`;
      if (key === seen) return; // ไม่มีเสียงใหม่ ไม่ต้องวาดซ้ำ
      seen = key;
      c.width = w * k;
      c.height = h * k;
      g.scale(k, k);
      const step = 7;
      const n = Math.floor(w / step);
      const tail = levels.current.slice(-n);
      for (let i = 0; i < n; i++) {
        const v = tail[i - (n - tail.length)];
        // ยกเสียงเบาให้เห็น: คนแก่พูดเบา ถ้าวาดตรง ๆ จะเหมือนไม่ได้ยิน
        const bar = v === undefined ? 4 : Math.max(4, Math.min(1, v ** 0.6 * 1.15) * h);
        g.fillStyle = v !== undefined && live ? on : off;
        g.beginPath();
        g.roundRect(i * step + 1, (h - bar) / 2, 4, bar, 2);
        g.fill();
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [levels, live]);
  return <canvas ref={ref} aria-hidden className={clsx("block h-28 w-full", className)} />;
}

export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "warn" | "error";
  children: React.ReactNode;
}) {
  return (
    <p
      className={clsx(
        "rounded-2xl border px-5 py-3.5",
        tone === "info" && "border-paper-400 bg-paper-200 text-earth-700",
        tone === "warn" && "border-warn-500/50 bg-warn-200/50 text-warn-900",
        tone === "error" && "border-red-300 bg-red-50 text-red-700"
      )}
    >
      {typeof children === "string" ? <Phrases>{children}</Phrases> : children}
    </p>
  );
}

/** แถบความคืบหน้า ใช้ในหน้า dashboard */
export function Progress({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-paper-300"
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-300 transition-[width] duration-500"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
