"use client";

/**
 * เมนูของหน้าดูแลระบบ — แถบซ้ายบนเดสก์ท็อป · แท็บเลื่อนข้างบนมือถือ
 *
 * ทุกปุ่มมีทั้งไอคอนและคำ ไม่ใช้ไอคอนเปล่า เพราะผู้ใช้หน้านี้คือคุณครูและทีมงานที่ไม่ได้เขียนโค้ด
 * เรียงจาก "งานประจำวัน" ไว้บน ส่วนหน้าที่เปิดนาน ๆ ครั้งอยู่ใต้เส้นคั่น
 */

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  BrainCircuit,
  FlaskConical,
  Home,
  Languages,
  ListChecks,
  LogOut,
  MessageCircle,
  ShieldCheck,
  Settings,
  Users,
} from "lucide-react";
import clsx from "clsx";

const MAIN = [
  { href: "/admin", label: "ภาพรวม", icon: Home },
  { href: "/admin/ai", label: "คุณภาพ AI", icon: BrainCircuit },
  { href: "/admin/questions", label: "คำถาม", icon: ListChecks },
  { href: "/admin/dialect", label: "คลังคำถิ่น", icon: Languages },
  { href: "/admin/feedback", label: "ความเห็นผู้ใช้", icon: MessageCircle },
];
const RARE = [
  { href: "/admin/research", label: "ข้อมูลวิจัย", icon: FlaskConical },
  { href: "/admin/privacy", label: "ความเป็นส่วนตัว", icon: ShieldCheck },
  { href: "/admin/health", label: "สุขภาพระบบ", icon: Activity },
  { href: "/admin/team", label: "ทีมงาน", icon: Users },
  { href: "/admin/settings", label: "ตั้งค่าเว็บ", icon: Settings },
];

export default function AdminNav({ email }: { email: string }) {
  const pathname = usePathname();
  const row = useRef<HTMLDivElement>(null);
  // มือถือ: แถบนี้ยาวกว่าจอ ต้องเลื่อนปุ่มของหน้าที่เปิดอยู่มาให้เห็น ไม่งั้นไม่รู้ว่าอยู่หน้าไหน
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>("[aria-current=page]");
    if (el && on) el.scrollLeft += on.getBoundingClientRect().left - (innerWidth - on.offsetWidth) / 2;
  }, [pathname]);
  const active = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  const item = (l: (typeof MAIN)[number]) => (
    <Link
      key={l.href}
      href={l.href}
      aria-current={active(l.href) ? "page" : undefined}
      className={clsx(
        "flex min-h-12 shrink-0 items-center gap-3 rounded-2xl px-4 text-[1.02rem] transition lg:min-h-11",
        active(l.href)
          ? "bg-ink-800 text-paper-50"
          : "text-earth-700 hover:bg-paper-200 hover:text-earth-900"
      )}
    >
      <l.icon size={19} aria-hidden />
      <span className="whitespace-nowrap">{l.label}</span>
    </Link>
  );

  return (
    <nav
      aria-label="เมนูดูแลระบบ"
      className="no-print border-b border-paper-300 bg-paper-100/90 lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:py-4"
    >
      <div className="hidden px-6 pb-3 lg:block">
        <p className="font-serif text-xl text-earth-900">ดูแลระบบ</p>
        <p className="mt-0.5 truncate text-sm text-earth-500" title={email}>
          {email}
        </p>
      </div>

      {/* มือถือ: แถวเดียวเลื่อนข้าง · เดสก์ท็อป: เรียงลงเป็นเมนู */}
      <div ref={row} className="snap-row flex gap-1 overflow-x-auto px-3 py-2 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:px-3 lg:py-0">
        {MAIN.map(item)}
        <div className="mx-4 my-1 hidden h-px bg-paper-300 lg:block" aria-hidden />
        {RARE.map(item)}
        <div className="mx-4 my-1 hidden h-px bg-paper-300 lg:block" aria-hidden />
        <Link
          href="/library"
          className="flex min-h-12 shrink-0 items-center gap-3 rounded-2xl px-4 text-earth-700 lg:min-h-11 transition hover:bg-paper-200 hover:text-earth-900"
        >
          <ArrowLeft size={19} aria-hidden />
          <span className="whitespace-nowrap">กลับไปที่แอป</span>
        </Link>
        {/* แถบหัวของแอปถูกซ่อนในหน้านี้ จึงต้องมีปุ่มออกจากระบบของตัวเอง (สำคัญเวลายืมเครื่องคนอื่นเปิด) */}
        <form action="/auth/signout" method="post" className="shrink-0">
          <button
            type="submit"
            className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 text-earth-700 lg:min-h-11 transition hover:bg-paper-200 hover:text-earth-900"
          >
            <LogOut size={19} aria-hidden />
            <span className="whitespace-nowrap">ออกจากระบบ</span>
          </button>
        </form>
      </div>
    </nav>
  );
}
