import Link from "next/link";
import { ShieldCheck, User } from "lucide-react";
import clsx from "clsx";

/**
 * สลับระหว่างใช้งานปกติกับแอดมิน — เห็นเฉพาะแอดมิน อยู่มุมเดิมทั้งสองโหมด กดกลับไปกลับมาได้ที่เดียว
 * เป็นแค่ทางลัด ด่านจริงคือ requireAdmin() ในทุกหน้า /admin
 */
export default function ModeSwitch({ at }: { at: "user" | "admin" }) {
  const side = (mode: typeof at, href: string, label: string, Icon: typeof User) => (
    <Link
      href={href}
      aria-current={mode === at ? "true" : undefined}
      className={clsx(
        "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[0.95rem] whitespace-nowrap max-sm:px-2.5 transition",
        mode !== at ? "text-earth-700 hover:text-earth-900" : at === "admin" ? "bg-ink-800 font-medium text-paper-50" : "bg-gold-200 font-medium text-earth-900",
      )}
    >
      <Icon size={16} className="max-sm:hidden" aria-hidden /> {label}
    </Link>
  );
  return (
    <div role="group" aria-label="สลับโหมด" className="inline-flex shrink-0 rounded-full border border-paper-400 bg-paper-50 p-0.5">
      {side("user", "/library", "ผู้ใช้", User)}
      {side("admin", "/admin", "แอดมิน", ShieldCheck)}
    </div>
  );
}
