"use client";

import { useEffect } from "react";

/**
 * สั่งให้แอนิเมชันใต้จอแรกเล่นตอนเลื่อนมาถึง — ครั้งเดียวแล้วหยุด ไม่วนซ้ำ
 * (เจ้าของโปรเจกต์กังวลว่าภาพที่ขยับตลอดจะน่ารำคาญ แต่หน้านิ่งสนิทก็ดูไม่มีชีวิต)
 *
 * ครอบกลุ่มด้วย data-mo แล้วใส่ class mo-* ข้างใน (ดู globals.css)
 * ซ่อนเฉพาะกลุ่มที่ยังอยู่ใต้จอ ของที่คนเห็นไปแล้วไม่กะพริบ และถ้า JS ไม่ทำงานทุกอย่างก็แสดงตามปกติ
 */
export default function LandingMotion() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.mo = "go";
          seen.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    const groups = [...document.querySelectorAll<HTMLElement>(".landing [data-mo]")].filter(
      (el) => el.getBoundingClientRect().top > innerHeight,
    );
    for (const el of groups) {
      el.dataset.mo = "wait";
      seen.observe(el);
    }
    return () => {
      seen.disconnect();
      for (const el of groups) el.dataset.mo = "";
    };
  }, []);
  return null;
}
