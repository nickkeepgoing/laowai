import { requireAdmin } from "@/lib/admin";
import { getContactUrl } from "@/lib/store";
import { AdminHeader } from "@/components/admin";
import ContactForm from "./ContactForm";

export const metadata = { title: "ตั้งค่าเว็บ — ดูแลระบบ" };

/** ตั้งค่าที่เปลี่ยนได้จากหน้าเว็บเลย ไม่ต้องเข้า Vercel */
export default async function SettingsPage() {
  await requireAdmin("/admin/settings");
  return (
    <>
      <AdminHeader title="ตั้งค่าเว็บ" sub="เปลี่ยนแล้วมีผลกับหน้าเว็บทันที ทุกการเปลี่ยนถูกบันทึกในหน้าความเป็นส่วนตัว" />
      <ContactForm current={await getContactUrl()} />
    </>
  );
}
