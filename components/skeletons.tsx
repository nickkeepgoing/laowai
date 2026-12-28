/**
 * โครงร่างระหว่างรอข้อมูล
 *
 * ปัญหาที่มาแก้: ทั้งแอปไม่มี loading.tsx, Suspense หรือ skeleton เลยสักไฟล์
 * /library รอ Promise.all สองชุดเรียงกัน (ชุดที่สองยิงต่อ session) โดยผู้ใช้
 * เห็นจอว่างเปล่าตลอดเวลานั้น ซึ่งแยกไม่ออกจาก "แอปค้าง"
 *
 * ⚠️ โครงร่างต้องมีรูปทรงใกล้ของจริง (rounded-3xl, p-6, ความสูงพอ ๆ กัน)
 * ถ้าไม่เหมือน พอข้อมูลมาถึงหน้าจะกระโดด ซึ่งผู้ใช้อ่านว่าเป็นบั๊ก
 *
 * animate-pulse ถูกปิดอัตโนมัติด้วยกฎ prefers-reduced-motion ที่มีอยู่แล้วใน globals.css
 */

import clsx from "clsx";
import { HOME_GRID, Page } from "./layout";

export function SkeletonLine({ className }: { className?: string }) {
  return <div className={clsx("h-4 animate-pulse rounded-full bg-paper-300", className)} />;
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={clsx("animate-pulse rounded-3xl bg-paper-200", className)} />;
}

/** ส่วนที่อยู่หลัง Suspense ในหน้าหลัก — ผู้เล่า → งานถัดไปกับหัวข้อ | หนังสือ */
export function HomeBodySkeleton() {
  return (
    <>
      <SkeletonBlock className="mt-4 h-40 sm:mt-6 sm:h-48" />
      <div className={HOME_GRID}>
        <div className="grid gap-5 lg:gap-6">
          <SkeletonBlock className="h-96" />
          <SkeletonBlock className="h-96" />
        </div>
        <SkeletonBlock className="h-96" />
      </div>
    </>
  );
}

export function LibrarySkeleton() {
  return (
    <Page width="app">
      <SkeletonLine className="h-9 w-4/5 max-w-md" />
      <HomeBodySkeleton />
    </Page>
  );
}

export function ReviewSkeleton() {
  return (
    <Page width="read">
      <SkeletonLine className="h-3 w-28" />
      <SkeletonLine className="mt-3 h-9 w-56" />
      <div className="mt-4 flex flex-wrap gap-2">
        {[40, 28, 44].map((w, i) => (
          <div
            key={i}
            className="h-8 animate-pulse rounded-full bg-paper-200"
            style={{ width: `${w}%`, maxWidth: 220 }}
          />
        ))}
      </div>
      <div className="card-soft mt-8 space-y-6 rounded-3xl p-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i}>
            <SkeletonLine className="w-full" />
            <SkeletonLine className="mt-2.5 w-11/12" />
            <SkeletonLine className="mt-2.5 w-3/5" />
          </div>
        ))}
      </div>
    </Page>
  );
}

export function InterviewSkeleton() {
  return (
    <Page width="read">
      <SkeletonLine className="h-3 w-24" />
      <SkeletonLine className="mt-3 h-8 w-64" />
      <div className="card-soft mt-8 rounded-3xl p-6">
        <SkeletonLine className="h-3 w-40" />
        <SkeletonLine className="mt-4 h-7 w-full" />
        <SkeletonLine className="mt-2.5 h-7 w-2/3" />
      </div>
      <SkeletonBlock className="mt-5 h-44" />
    </Page>
  );
}
