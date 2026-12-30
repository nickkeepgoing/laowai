import Link from "next/link";
import { DEMO_BOOK } from "@/lib/chrome";
import { glue } from "@/lib/thai";
import Logo from "./Logo";

/**
 * ท้ายเว็บของหน้าสาธารณะ — คนที่ยังไม่รู้จักเรามักเลื่อนมาดูตรงนี้ว่าใครทำ ติดต่อได้ไหม ข้อมูลไปไหน
 * ใส่เฉพาะลิงก์ที่มีหน้าจริง ไม่ใส่โซเชียลหรือที่อยู่จนกว่าจะมีของจริง
 */
export default function SiteFooter({ contactUrl }: { contactUrl?: string }) {
  const groups: [string, [string, string][]][] = [
    [
      "บริการ",
      [
        ["/#how", "วิธีใช้งาน"],
        [DEMO_BOOK, "ตัวอย่างหนังสือ"],
        ["/#pricing", "ค่าบริการ"],
        ["/#faq", "คำถามที่พบบ่อย"],
      ],
    ],
    [
      "บัญชี",
      [
        ["/interview/new", "เริ่มเก็บเรื่อง"],
        ["/login", "เข้าสู่ระบบ"],
        ["/library", "หนังสือของครอบครัว"],
      ],
    ],
    [
      "ความเป็นส่วนตัว",
      [
        ["/privacy", "นโยบายความเป็นส่วนตัว"],
        ["/privacy#consent", "ความยินยอมของผู้เล่า"],
        ["/privacy#rights", "การลบข้อมูล"],
        ...(contactUrl ? ([[contactUrl, "ติดต่อทีมงาน"]] as [string, string][]) : []),
      ],
    ],
  ];
  return (
    <footer className="no-print border-t border-paper-300 bg-paper-200/60">
      <div className="mx-auto grid max-w-6xl gap-x-8 gap-y-10 px-5 py-12 sm:px-6 lg:grid-cols-[1.4fr_2fr] lg:py-16">
        <div>
          <Logo size={36} withWordmark />
          <p className="mt-4 max-w-sm text-earth-700">
            บริการบันทึกเรื่องราวชีวิตของผู้ใหญ่ในครอบครัว เป็นหนังสือที่อ่านได้และฟังเสียงจริงของท่านได้
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
          {groups.map(([title, links]) => (
            <nav key={title} aria-label={title} className="last:max-sm:col-span-2">
              <p className="font-medium text-earth-900">{title}</p>
              <ul className="mt-2">
                {links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="inline-flex min-h-11 items-center text-earth-700 underline-offset-4 hover:text-earth-900 hover:underline">
                      {glue(label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="border-t border-paper-300">
        <p className="mx-auto max-w-6xl px-5 py-6 text-sm text-earth-700 sm:px-6">
          © {new Date().getFullYear() + 543} เล่าไว้ พัฒนาโดยทีม STAR PLATINUM
        </p>
      </div>
    </footer>
  );
}
