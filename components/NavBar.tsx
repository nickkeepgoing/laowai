"use client";

/**
 * แถบบน — มีสองแบบตามสถานะล็อกอิน
 *
 * ยังไม่ล็อกอิน: แถบเต็มความกว้างแบบเดียวกัน ลิงก์ชวนอ่าน + เข้าสู่ระบบ + เริ่มเก็บเรื่อง
 * ล็อกอินแล้ว: แถบเต็มความกว้างแบบแอป (Facebook/LINE) โลโก้ซ้าย ลิงก์กลาง ปุ่มเล่าเรื่องใหม่ และรูปโปรไฟล์ขวาสุด
 *
 * ของเดิมหลังล็อกอินมีแถบนำทางสามชุด (แถบบนที่เหลือแค่โลโก้ · แถบไอคอนซ้าย · แท็บล่าง)
 * และไม่มีรูปโปรไฟล์ให้กด ผู้ใช้หาหน้าตั้งค่าไม่เจอ ตอนนี้เหลือแถบบนนี้ + แท็บล่างบนมือถือ
 *
 * เลื่อนลง = ซ่อน (ไม่บังเนื้อหา) · เลื่อนขึ้นนิดเดียว = โผล่กลับมา
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, Menu, Mic, Plus, X } from "lucide-react";
import clsx from "clsx";
import { DEMO_BOOK } from "@/lib/chrome";
import { HelpButton } from "./HelpBot";
import Logo from "./Logo";
import ModeSwitch from "./ModeSwitch";
import ProfileMenu from "./ProfileMenu";

const PUBLIC_LINKS = [
  { href: "/#how", label: "วิธีใช้งาน" },
  { href: "/#ask", label: "คำถามชวนคุย" },
  { href: "/#pricing", label: "ค่าบริการ" },
  { href: "/#faq", label: "คำถามที่พบบ่อย" },
];

const APP_LINKS = [
  { href: "/library", label: "หน้าหลัก" },
  { href: "/library#books", label: "หนังสือของครอบครัว" },
];

export default function NavBar({
  signedIn,
  name,
  email,
  avatar,
  admin,
}: {
  signedIn: boolean;
  name: string;
  email: string;
  avatar?: string;
  admin: boolean;
}) {
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 12);
      if (Math.abs(y - last) > 6) {
        setHidden(y > last && y > 96);
        last = y;
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // หน้าอัดเสียงมีหัวของตัวเอง — กดโลโก้พลาดกลางคันแล้วเสียงที่ท่านกำลังเล่าหาย
  if (/^\/interview\/(?!new$)/.test(pathname)) return null;

  const onLogin = pathname.startsWith("/login");

  /* ───────── ล็อกอินแล้ว: แถบแอปเต็มความกว้าง ───────── */
  if (signedIn) {
    return (
      <header
        className={clsx(
          "no-print fixed inset-x-0 top-0 z-50 border-b bg-paper-50/90 backdrop-blur-xl transition-[transform,border-color] duration-300",
          scrolled ? "border-paper-300" : "border-transparent",
          hidden && "-translate-y-full",
        )}
      >
        <nav className="mx-auto flex h-16 max-w-[75rem] items-center gap-2 px-4 sm:gap-3 sm:px-6">
          <Link
            href="/library"
            aria-label="เล่าไว้ — หน้าหลัก"
            className="flex min-h-11 items-center"
          >
            <Logo size={30} withWordmark />
          </Link>

          <div className="ml-6 hidden items-center gap-1 md:flex">
            {APP_LINKS.map((l) => {
              const active = l.href === "/library" && pathname === "/library";
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "rounded-full px-4 py-2 text-[0.95rem] transition",
                    active
                      ? "bg-gold-200 font-medium text-ink-900"
                      : "text-earth-700 hover:bg-paper-200",
                  )}
                >
                  {l.label}
                </Link>
              );
            })}
          </div>

          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <HelpButton />
            {/* มือถือใช้ปุ่มไมค์กลางแท็บล่างแทน และหน้าหลักมีปุ่มทองของงานถัดไปอยู่แล้ว — ไม่ให้มีปุ่มเริ่มซ้ำกันในจอเดียว */}
            {pathname !== "/library" && (
              <Link
                href="/interview/new"
                className="hidden min-h-11 items-center gap-1.5 rounded-full btn-warm px-5 font-medium transition md:inline-flex"
              >
                <Plus size={18} /> เล่าเรื่องใหม่
              </Link>
            )}
            {admin && <ModeSwitch at="user" />}
            <ProfileMenu
              name={name}
              email={email}
              avatar={avatar}
              admin={admin}
            />
          </div>
        </nav>
      </header>
    );
  }

  /* ───────── ยังไม่ล็อกอิน ───────── */
  return (
    <header
      className={clsx(
        "no-print fixed inset-x-0 top-0 z-50 border-b transition-[transform,border-color,background-color] duration-300",
        scrolled || open ? "border-paper-300 bg-paper-50/95 backdrop-blur-xl" : "border-transparent",
        hidden && !open && "-translate-y-full",
      )}
    >
      <nav className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          aria-label="เล่าไว้ — หน้าหลัก"
          className="flex min-h-11 items-center"
        >
          <Logo size={30} withWordmark />
        </Link>

        {onLogin ? (
          <div className="flex items-center">
            <HelpButton />
            <Link href="/" className="inline-flex min-h-11 items-center rounded-full px-4 text-earth-700 hover:bg-paper-200">
              กลับหน้าแรก
            </Link>
          </div>
        ) : (
          <>
            <div className="hidden items-center gap-1 lg:flex">
              {PUBLIC_LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="rounded-xl px-3.5 py-2 text-earth-700 transition hover:bg-paper-200 hover:text-earth-900"
                >
                  {l.label}
                </Link>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <HelpButton className="max-sm:hidden" />
              <Link
                href="/login"
                className="hidden min-h-11 items-center rounded-xl px-4 font-medium text-earth-800 transition hover:bg-paper-200 sm:inline-flex"
              >
                เข้าสู่ระบบ
              </Link>
              <Link
                href="/interview/new"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl btn-warm px-5 font-medium transition max-sm:px-4 max-sm:text-[0.95rem]"
              >
                <Mic size={15} /> เริ่มเก็บเรื่อง
              </Link>
              <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-label={open ? "ปิดเมนู" : "เปิดเมนู"}
                aria-expanded={open}
                className="grid h-11 w-11 place-items-center rounded-full text-earth-700 transition hover:bg-paper-200 lg:hidden"
              >
                {open ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </>
        )}
      </nav>

      {open && (
        <div className="border-t border-paper-300 px-2 py-2 lg:hidden">
          {PUBLIC_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="flex min-h-12 items-center rounded-2xl px-5 text-earth-800 hover:bg-paper-100"
            >
              {l.label}
            </Link>
          ))}
          <Link
            href={DEMO_BOOK}
            onClick={() => setOpen(false)}
            className="flex min-h-12 items-center gap-2 rounded-2xl px-5 text-earth-800 hover:bg-paper-100"
          >
            <BookOpen size={18} /> ตัวอย่างหนังสือ
          </Link>
          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="flex min-h-12 items-center rounded-2xl px-5 font-medium text-ink-800 hover:bg-paper-100 sm:hidden"
          >
            เข้าสู่ระบบ
          </Link>
        </div>
      )}
    </header>
  );
}
