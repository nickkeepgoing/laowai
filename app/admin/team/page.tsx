import { requireAdmin } from "@/lib/admin";
import { ADMIN_EMAILS } from "@/lib/env";
import { adminInviteList, adminTeamList } from "@/lib/store";
import { AdminHeader, ConfigProblem } from "@/components/admin";
import TeamManager from "./TeamManager";

export const metadata = { title: "ทีมงาน — ดูแลระบบ" };

/** ทีมงาน — ชวนคนเข้ามาช่วยดูแลโดยไม่ต้องเข้า Vercel */
export default async function TeamPage() {
  const admin = await requireAdmin("/admin/team");
  let members, invites;
  try {
    members = await adminTeamList(admin);
    invites = admin.owner ? await adminInviteList(admin) : [];
  } catch (e) {
    return <ConfigProblem message={e instanceof Error ? e.message : String(e)} />;
  }
  return (
    <>
      <AdminHeader
        title="ทีมงาน"
        sub="คนในทีมเห็นตัวเลขรวมของทุกครอบครัว ตรวจคำถิ่น และส่งออกข้อมูลวิจัยได้ ชวนเฉพาะคนที่ไว้ใจ ทุกการเพิ่มและเอาออกถูกบันทึกในหน้าความเป็นส่วนตัว"
      />
      <TeamManager owners={ADMIN_EMAILS} members={members} invites={invites} me={admin.email} canManage={admin.owner} />
    </>
  );
}
