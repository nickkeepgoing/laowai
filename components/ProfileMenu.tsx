"use client";

/**
 * รูปโปรไฟล์มุมขวาบน + เมนู — แบบเดียวกับ Facebook/LINE ที่ผู้ใช้ Gen X/Y คุ้นมือ
 *
 * ทุกอย่างเกี่ยวกับบัญชีอยู่ที่เดียว: แก้ไขโปรไฟล์ · หนังสือ · (ทีมงาน) เชิญทีม/ดูแลระบบ · ออกจากระบบ
 * ของเดิมกระจายอยู่สามที่ (แถบซ้าย แท็บล่าง แผ่นบัญชี) และไม่มีหน้าตั้งค่าเลย ผู้ทดสอบหาไม่เจอ
 *
 * ⚠️ ลิงก์ดูแลระบบในนี้เป็นความสะดวกเท่านั้น ด่านจริงคือ requireAdmin() ในทุกหน้า /admin
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronRight, LayoutDashboard, LogOut, Settings, UserPen, UserPlus } from "lucide-react";
import Avatar from "./Avatar";

export default function ProfileMenu({
  name,
  email,
  avatar,
  admin,
}: {
  name: string;
  email: string;
  avatar?: string;
  admin: boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  // ปิดเมื่อกดนอกเมนูหรือกด Esc — พฤติกรรมเดียวกับเมนูทั่วไป ไม่ต้องหาปุ่มปิด
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex min-h-12 items-center gap-3 rounded-xl px-3 text-earth-800 transition hover:bg-paper-100";

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="เมนูบัญชี"
        className="rounded-full ring-2 ring-transparent transition hover:ring-gold-300 focus-visible:ring-gold-400"
      >
        <Avatar name={name} src={avatar} size={40} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute top-[calc(100%+0.5rem)] right-0 z-50 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-paper-300 bg-paper-50 p-2 shadow-[0_24px_60px_-20px_rgba(30,27,75,0.35)]"
        >
          {/* หัวเมนู = การ์ดโปรไฟล์ กดแล้วไปแก้ไขได้เลย */}
          <Link href="/account" role="menuitem" className="flex items-center gap-3 rounded-xl p-3 transition hover:bg-paper-100">
            <Avatar name={name} src={avatar} size={48} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-earth-900">{name || "บัญชีของคุณ"}</span>
              <span className="block truncate text-sm text-earth-500">{email}</span>
            </span>
            <ChevronRight size={18} className="text-earth-400" />
          </Link>

          <div className="my-1 h-px bg-paper-300" />

          <Link href="/account" role="menuitem" className={item}>
            <Icon><UserPen size={18} /></Icon> แก้ไขโปรไฟล์
          </Link>
          <Link href="/library#books" role="menuitem" className={item}>
            <Icon><BookOpen size={18} /></Icon> หนังสือของครอบครัว
          </Link>

          {admin && (
            <>
              <p className="mt-2 px-3 pb-1 text-xs font-medium text-earth-500">ทีมดูแลระบบ</p>
              <Link href="/admin/team" role="menuitem" className={item}>
                <Icon><UserPlus size={18} /></Icon> เชิญทีมงาน
              </Link>
              <Link href="/admin" role="menuitem" className={item}>
                <Icon><LayoutDashboard size={18} /></Icon> หน้าดูแลระบบ
              </Link>
              <Link href="/admin/settings" role="menuitem" className={item}>
                <Icon><Settings size={18} /></Icon> ตั้งค่าเว็บ
              </Link>
            </>
          )}

          <div className="my-1 h-px bg-paper-300" />
          <form action="/auth/signout" method="post">
            <button type="submit" role="menuitem" className={`${item} w-full text-left`}>
              <Icon><LogOut size={18} /></Icon> ออกจากระบบ
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function Icon({ children }: { children: React.ReactNode }) {
  return <span className="grid h-9 w-9 place-items-center rounded-full bg-paper-200 text-earth-700">{children}</span>;
}
