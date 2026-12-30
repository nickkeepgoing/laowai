/**
 * คอนเทนเนอร์กลางของหน้าหลังล็อกอิน
 *
 * ปัญหาที่มาแก้: ก่อนหน้านี้ความกว้างและระยะขอบไม่มีกฎเลย
 *   /library        max-w-4xl ตอนว่าง · max-w-5xl ตอนมีข้อมูล
 *   interview/new   max-w-2xl px-4
 *   สัมภาษณ์/ตรวจ   max-w-3xl px-4
 *   หน้า error      max-w-xl
 * ผู้ใช้เลยรู้สึกว่าแต่ละหน้า "กว้างไม่เท่ากัน" โดยไม่รู้สาเหตุ
 *
 * ระบบ breakpoint ของโปรเจกต์นี้: sm 640 · md 768 · lg 1024 · xl 1280
 * ก่อนหน้านี้ทั้งแอปใช้ md: แค่ 2 ครั้ง ทำให้ช่วง 640–1024px ไม่มีการปรับอะไรเลย
 */

import clsx from "clsx";
import { glue } from "@/lib/thai";

/** ความกว้าง 3 แบบเท่านั้น เลือกตามลักษณะเนื้อหา ไม่ใช่ตามความรู้สึก */
const WIDTH = {
  /** ฟอร์มกรอกข้อมูล — แคบเพื่อให้สายตาไม่ต้องกวาดไกล */
  form: "max-w-2xl",
  /** เนื้อหาที่ต้องอ่านยาว ๆ — ความกว้างบรรทัดกำลังพออ่านสบาย */
  read: "max-w-3xl",
  /** หน้ารวมที่มีการ์ดหลายใบ — กว้างได้บนจอใหญ่ */
  app: "max-w-5xl xl:max-w-[75rem]",
} as const;

export function Page({
  width = "read",
  className,
  children,
}: {
  width?: keyof typeof WIDTH;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    /*
     * .app-shell คือแผงขาวลอยบนเดสก์ท็อป (ดู globals.css)
     * และเป็นตัวบอก CSS ว่า "นี่คือหน้าในตัวแอป" เพื่อเปลี่ยนพื้นหลังเป็นแสงนุ่ม ๆ
     * บนมือถือมันไม่มีกรอบ เพราะจอแคบอยู่แล้ว กรอบจะกินพื้นที่โดยเปล่าประโยชน์
     */
    <div className="app-shell">
      <main
        className={clsx(
          "relative mx-auto px-5 py-8 sm:px-6 sm:py-10 lg:px-10 lg:py-12",
          WIDTH[width],
          className
        )}
      >
        {children}
      </main>
    </div>
  );
}

/** ลำดับกับเวลาหน่วงของแอนิเมชันหน้าแรก (ดู data-mo ใน globals.css) ที่อื่นไม่มีผล */
export const mo = (i: number, delay = 0) => ({ "--i": i, "--d": `${delay}s` }) as React.CSSProperties;

/** แท่งเสียงสีทอง — อยู่เหนือหัวข้อใหญ่ทุกหน้า เห็นแล้วรู้ทันทีว่าตรงนี้คือหัวข้อ */
export function WaveBars({ className }: { className?: string }) {
  return (
    <span aria-hidden className={clsx("flex h-8 items-center gap-1.5", className)}>
      {[12, 22, 32, 18, 26].map((h, i) => (
        <span key={i} className="mo-bar w-1.5 rounded-full bg-gold-500" style={{ height: h, ...mo(i) }} />
      ))}
    </span>
  );
}

/**
 * ขึ้นบรรทัดใหม่ตรงช่องไฟก่อน — เบราว์เซอร์ตัดคำไทยเองแล้วมักได้ "คะ" หรือ "คุณ" ไปค้างบรรทัดถัดไป
 * วลียาวปล่อยให้ตัดตามคำ ไม่งั้นยกทั้งวลีลงมาแล้วบรรทัดบนเหลือนิดเดียว
 */
export function Phrases({ children }: { children: string }) {
  return children.split(" ").map((p, i) => (
    <span key={i}>
      {i > 0 && " "}
      {p.length <= 26 ? <span className="inline-block">{glue(p)}</span> : glue(p)}
    </span>
  ));
}

/** หัวของทุกหน้าหลังล็อกอิน — แท่งเสียง, หมวด, ชื่อหน้าตัวหนาใหญ่, คำอธิบายหนึ่งบรรทัด */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
}) {
  return (
    <header>
      <WaveBars className="mb-3" />
      {eyebrow && <div className="text-lg text-earth-700">{eyebrow}</div>}
      <h1 className="font-serif text-[2rem] leading-[1.3] text-earth-900 sm:text-[2.6rem]">{title}</h1>
      {subtitle && <p className="mt-2 text-lg leading-relaxed text-earth-700">{typeof subtitle === "string" ? <Phrases>{subtitle}</Phrases> : subtitle}</p>}
    </header>
  );
}

/**
 * กรอบหนึ่งกรอบของหน้าหลัก — ชื่ออยู่ในแถบบนคั่นด้วยเส้นเสมอ มองปราดเดียวรู้ว่ากรอบไหนคืออะไร จบตรงไหน
 * flush = เนื้อหาชิดขอบ (มีภาพเต็มกรอบ)
 */
export function Panel({
  id,
  title,
  flush,
  className,
  children,
}: {
  id?: string;
  title: string;
  flush?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={clsx("app-card min-w-0 scroll-mt-20 overflow-hidden", className)}>
      <h2 className="border-b border-paper-300 bg-paper-200/60 px-5 py-3 font-serif text-[1.3rem] leading-snug text-earth-900 sm:px-7">
        {title}
      </h2>
      <div className={flush ? undefined : "p-5 sm:p-7"}>{children}</div>
    </section>
  );
}

/** สองคอลัมน์ของหน้าหลัก ซ้าย = งาน ขวา = หนังสือ · โครงร่างตอนรอใช้ตัวเดียวกัน หน้าจึงไม่กระโดด */
export const HOME_GRID = "mt-5 grid gap-5 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]";

/** ระยะห่างแนวตั้งระหว่างบล็อก ใช้ค่าเดียวกันทุกหน้า */
export function Section({
  title,
  className,
  children,
}: {
  title?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={clsx("mt-8 sm:mt-10", className)}>
      {title && <h2 className="mb-4 font-serif text-[1.7rem] text-earth-900">{title}</h2>}
      {children}
    </section>
  );
}
