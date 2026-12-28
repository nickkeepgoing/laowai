import { Ban, FlaskConical, FolderLock, Handshake, Trash2, Users } from "lucide-react";
import { Page, PageHeader } from "@/components/layout";
import SiteFooter from "@/components/SiteFooter";
import { getContactUrl } from "@/lib/store";

export const metadata = { title: "นโยบายความเป็นส่วนตัว — เล่าไว้" };

/** เรียงตามลำดับเดียวกับ items ข้างล่าง */
const ICONS = [FolderLock, Handshake, Users, FlaskConical, Ban, Trash2];

/**
 * สรุปสิ่งที่ระบบทำกับข้อมูลจริง ๆ เป็นภาษาคน — อิงจากโค้ดในโปรเจกต์นี้ ไม่ใช่สัญญาลอย ๆ
 * ⚠️ ยังไม่ใช่เอกสารทางกฎหมายที่ทนายตรวจแล้ว ก่อนเปิดให้คนทั่วไปใช้ต้องให้ผู้เชี่ยวชาญ PDPA ทบทวน
 */
export default async function PrivacyPage() {
  const items: [string, string][] = [
    ["เราเก็บอะไร", "อีเมลสำหรับเข้าสู่ระบบ ชื่อที่ใช้เรียกผู้เล่า ภาคและจังหวัด เสียงที่อัด ข้อความถอดเสียง และบทที่เรียบเรียงแล้ว"],
    ["ความยินยอม", "ก่อนอัดทุกครั้ง ผู้เล่าต้องได้ฟังข้อความขอความยินยอมและตอบตกลง จะเป็นเสียงอัดหรือการติ๊กยืนยันก็ได้ ระบบไม่ให้เริ่มถ้ายังไม่มี"],
    ["ใครเห็นได้", "เฉพาะบัญชีของคุณ คนอื่นเห็นได้เฉพาะหนังสือที่คุณยืนยันและแชร์ลิงก์ให้ ลิงก์เป็นรหัสที่เดาไม่ได้"],
    ["งานวิจัย", "ทีมงานเห็นเนื้อหาของครอบครัวได้เฉพาะเมื่อครอบครัวเลือกยินยอมให้ใช้เพื่อวิจัย และทุกครั้งที่เปิดดูจะถูกบันทึกไว้ ข้อมูลที่ส่งออกตัดชื่อและเสียงออกเสมอ"],
    ["สิ่งที่เราไม่ทำ", "ไม่ขายข้อมูล ไม่สร้างเสียงหรือ AI ที่เลียนแบบผู้เล่า และไม่นำเสียงไปฝึก AI ถ้าไม่ได้รับความยินยอมแยกต่างหาก"],
    ["สิทธิ์ของคุณ", "ลบเรื่องเล่า เสียง และหนังสือทั้งหมดได้เองที่หน้าบัญชีของฉัน ยกเลิกลิงก์หนังสือได้ที่หน้าหลัก ส่วนการขอสำเนาข้อมูลหรือปิดบัญชี ติดต่อทีมงานได้ทุกเมื่อ ตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)"],
  ];
  // ปลายทางของลิงก์ท้ายเว็บ
  const ids: Record<string, string> = { ความยินยอม: "consent", สิทธิ์ของคุณ: "rights" };
  return (
    <>
    <Page width="read">
      <PageHeader
        title="นโยบายความเป็นส่วนตัว"
        subtitle="เสียงของท่านเป็นของครอบครัว หน้านี้สรุปว่าเราเก็บอะไรและดูแลอย่างไร"
      />
      {/* หนึ่งเรื่องหนึ่งการ์ด มีไอคอนกับหัวข้อตัวหนา กวาดตาหาเรื่องที่อยากรู้ได้โดยไม่ต้องอ่านทั้งหน้า */}
      <div className="mt-8 space-y-4">
        {items.map(([t, d], i) => {
          const Icon = ICONS[i];
          return (
            <section key={t} id={ids[t]} className="app-card flex scroll-mt-24 flex-col gap-4 p-5 sm:flex-row sm:gap-6 sm:p-7">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gold-200 text-earth-900">
                <Icon size={26} aria-hidden />
              </span>
              <div>
                <h2 className="font-serif text-2xl text-earth-900">{t}</h2>
                <p className="mt-1.5 text-lg leading-relaxed text-earth-700">{d}</p>
              </div>
            </section>
          );
        })}
      </div>
    </Page>
    <SiteFooter contactUrl={await getContactUrl()} />
    </>
  );
}
