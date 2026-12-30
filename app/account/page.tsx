import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, ChevronRight, KeyRound, LayoutDashboard, LayoutGrid, LogOut, MessageCircle, Settings, Shield, UserPlus } from "lucide-react";
import { getContactUrl, myProfile } from "@/lib/store";
import { currentAdmin } from "@/lib/admin";
import { DEMO_BOOK, NEW_PASSWORD } from "@/lib/chrome";
import { Page, PageHeader } from "@/components/layout";
import { isSpeaker } from "@/lib/speaker";
import ProfileForm from "./ProfileForm";
import DeleteData from "./DeleteData";

export const metadata = { title: "บัญชีของฉัน — เล่าไว้", robots: { index: false } };
export const dynamic = "force-dynamic";

/**
 * หน้าบัญชี — ที่เดียวที่รวมทุกอย่างเกี่ยวกับตัวผู้ใช้ เปิดจากรูปโปรไฟล์มุมขวาบน
 * เรียงแบบหน้าตั้งค่าของ Facebook/LINE: การ์ดโปรไฟล์ก่อน แล้วเป็นรายการลิงก์เป็นกลุ่ม
 */
export default async function AccountPage() {
  const me = await myProfile();
  if (!me) redirect("/login?next=/account");
  const [admin, contactUrl] = await Promise.all([currentAdmin(), getContactUrl()]);

  return (
    <Page width="form">
      <PageHeader title="บัญชีของฉัน" />

      <ProfileForm
        name={me.name}
        email={me.email}
        avatar={me.avatar}
        speaker={isSpeaker(me.speaker) ? me.speaker : null}
      />

      <Group title="ครอบครัวของฉัน">
        <Row href="/library" icon={<LayoutGrid size={18} />} label="หน้าหลัก" sub="งานถัดไปและผู้เล่าทั้งหมด" />
        <Row href="/library#books" icon={<BookOpen size={18} />} label="หนังสือของครอบครัว" />
      </Group>

      {admin && (
        <Group title={admin.owner ? "ทีมดูแลระบบ · เจ้าของ" : "ทีมดูแลระบบ"}>
          <Row href="/admin/team" icon={<UserPlus size={18} />} label="เชิญทีมงาน" sub="ส่งลิงก์เชิญให้คนในทีมทาง LINE" />
          <Row href="/admin" icon={<LayoutDashboard size={18} />} label="หน้าดูแลระบบ" />
          <Row href="/admin/settings" icon={<Settings size={18} />} label="ตั้งค่าเว็บ" sub="ช่องทางติดต่อ ฯลฯ" />
        </Group>
      )}

      <Group title="ช่วยเหลือ">
        <Row href={DEMO_BOOK} icon={<BookOpen size={18} />} label="ดูหนังสือตัวอย่าง" sub="เห็นปลายทางก่อนเริ่ม" />
        {contactUrl && <Row href={contactUrl} icon={<MessageCircle size={18} />} label="ติดต่อทีมงาน" />}
      </Group>

      <Group title="ความปลอดภัยและความเป็นส่วนตัว">
        <Row href={NEW_PASSWORD} icon={<KeyRound size={18} />} label="ตั้งหรือเปลี่ยนรหัสผ่าน" />
        <Row href="/privacy" icon={<Shield size={18} />} label="ข้อมูลของคุณและสิทธิ์ตาม PDPA" />
        <DeleteData />
      </Group>

      <form action="/auth/signout" method="post" className="mt-10">
        <button
          type="submit"
          className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl border border-paper-300 bg-paper-50 font-medium text-red-600 transition hover:bg-red-50"
        >
          <LogOut size={18} /> ออกจากระบบ
        </button>
      </form>
    </Page>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 font-serif text-2xl text-earth-900">{title}</h2>
      <div className="divide-y divide-paper-300 overflow-hidden rounded-2xl border border-paper-300 bg-paper-50">{children}</div>
    </section>
  );
}

function Row({ href, icon, label, sub }: { href: string; icon: React.ReactNode; label: string; sub?: string }) {
  return (
    <Link href={href} className="flex min-h-17 items-center gap-3 px-4 py-3 transition hover:bg-paper-100">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-200 text-ink-900">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-medium text-earth-900">{label}</span>
        {sub && <span className="block text-earth-700">{sub}</span>}
      </span>
      <ChevronRight size={18} className="text-earth-400" />
    </Link>
  );
}
