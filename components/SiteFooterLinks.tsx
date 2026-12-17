import Link from "next/link";
import clsx from "clsx";

/**
 * ลิงก์ท้ายหน้าที่ต้องมีทั้งหน้าแรกและหน้า login — นโยบายความเป็นส่วนตัว และช่องทางติดต่อ
 * contactUrl มาจากหน้า /admin/settings (ส่งเข้ามาเพราะหน้าแรกเป็น client component อ่านฐานข้อมูลเองไม่ได้)
 */
export default function SiteFooterLinks({
  className,
  contactUrl,
  privacy = true,
}: {
  className?: string;
  contactUrl?: string;
  /** ปิดในหน้าที่มีลิงก์นโยบายอยู่แล้ว หรือเป็นหน้านโยบายเอง */
  privacy?: boolean;
}) {
  if (!privacy && !contactUrl) return null;
  return (
    <nav aria-label="ข้อมูลเพิ่มเติม" className={clsx("flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm", className)}>
      {privacy && (
        <Link href="/privacy" className="inline-flex min-h-11 items-center text-earth-700 underline-offset-4 hover:underline">
          นโยบายความเป็นส่วนตัว
        </Link>
      )}
      {contactUrl && (
        <a href={contactUrl} className="inline-flex min-h-11 items-center text-earth-700 underline-offset-4 hover:underline">
          ติดต่อทีมงาน
        </a>
      )}
    </nav>
  );
}
