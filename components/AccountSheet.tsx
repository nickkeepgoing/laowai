"use client";

/**
 * เมนูบัญชีแบบแผ่นเลื่อนขึ้น
 *
 * แยกออกมาเพราะมีสองที่เปิดมัน: แท็บ "บัญชี" ในแถบล่างบนมือถือ
 * และอวาตาร์ท้ายแถบไอคอนซ้ายบนเดสก์ท็อป ถ้าเขียนซ้ำสองที่จะค่อย ๆ ไม่เหมือนกัน
 *
 * เป็นแผ่น ไม่ใช่หน้าใหม่ เพราะมีให้ทำไม่กี่อย่าง ไม่คุ้มให้ผู้ใช้หลงไปอีกหน้า
 */

import Link from "next/link";
import { BookOpen, Eye, LogOut, ShieldCheck } from "lucide-react";
import Sheet from "./Sheet";
import { DEMO_BOOK } from "@/lib/chrome";

export default function AccountSheet({
  open,
  onClose,
  name,
  avatar,
  admin = false,
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  avatar?: string;
  admin?: boolean;
}) {
  const item =
    "flex min-h-14 items-center gap-3 rounded-2xl border border-paper-300 px-5 text-earth-800 transition hover:border-gold-400 hover:bg-paper-100";
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={name ? `คุณ${name}` : "บัญชีของคุณ"}
      description="เรื่องทั้งหมดผูกกับบัญชีนี้ คนอื่นเห็นได้เฉพาะหนังสือที่คุณแชร์ลิงก์ให้"
      leading={
        avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatar} alt="" className="h-12 w-12 shrink-0 rounded-full border border-paper-300 object-cover" />
        ) : (
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gold-200 font-serif text-xl text-earth-900">
            {name.slice(0, 1).toUpperCase() || "?"}
          </span>
        )
      }
    >
      <div className="flex flex-col gap-2">
        <Link href="/library#books" onClick={onClose} className={item}>
          <BookOpen size={19} className="text-gold-500" />
          หนังสือของครอบครัว
        </Link>
        <Link href={DEMO_BOOK} onClick={onClose} className={item}>
          <Eye size={19} className="text-gold-500" />
          ดูตัวอย่างหนังสือ
        </Link>

        {admin && (
          <Link href="/admin" onClick={onClose} className={item}>
            <ShieldCheck size={19} className="text-gold-500" />
            ดูแลระบบ (เฉพาะทีมงาน)
          </Link>
        )}
      </div>

      {/* ออกจากระบบไม่ใช่งานที่อยากให้กดบ่อย — ตัวหนังสือสีแดงล่างสุด ไม่มีกรอบให้แย่งสายตา */}
      <form action="/auth/signout" method="post" className="mt-5 border-t border-paper-300 pt-3">
        <button
          type="submit"
          className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-5 text-left text-red-700 transition hover:bg-red-50"
        >
          <LogOut size={19} />
          ออกจากระบบ
        </button>
      </form>
    </Sheet>
  );
}
