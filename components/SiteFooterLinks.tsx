import Link from "next/link";
import clsx from "clsx";
import { CONTACT_URL } from "@/lib/chrome";

/** ลิงก์ท้ายหน้าที่ต้องมีทั้งหน้าแรกและหน้า login — นโยบายความเป็นส่วนตัว และช่องทางติดต่อ */
export default function SiteFooterLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="ข้อมูลเพิ่มเติม" className={clsx("flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm", className)}>
      <Link href="/privacy" className="inline-flex min-h-11 items-center text-earth-700 underline-offset-4 hover:underline">
        นโยบายความเป็นส่วนตัว
      </Link>
      {CONTACT_URL && (
        <a href={CONTACT_URL} className="inline-flex min-h-11 items-center text-earth-700 underline-offset-4 hover:underline">
          ติดต่อทีมงาน
        </a>
      )}
    </nav>
  );
}
