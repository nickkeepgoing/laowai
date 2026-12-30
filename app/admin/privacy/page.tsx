import { requireAdmin } from "@/lib/admin";
import { adminAccessLog, adminDeletionLog, adminSnapshot } from "@/lib/store";
import { fmtDate, fmtNum, fmtPct, ratio } from "@/lib/analytics";
import { AdminHeader, Block, ConfigProblem, Empty, Stat, StatGrid, Table } from "@/components/admin";
import RevokeForm from "./RevokeForm";

export const metadata = { title: "ความเป็นส่วนตัว — ดูแลระบบ" };

/**
 * ความเป็นส่วนตัว — หลักฐานที่ใช้ตอบคำถามเรื่อง PDPA
 * ใครยินยอมอะไร · อะไรถูกลบไปแล้ว · ใครในทีมเปิดดูอะไร · และเพิกถอนลิงก์ตามคำขอได้
 */
export default async function PrivacyPage() {
  const admin = await requireAdmin("/admin/privacy");

  let data;
  try {
    data = await Promise.all([adminSnapshot(admin, null), adminDeletionLog(admin), adminAccessLog(admin)]);
  } catch (e) {
    return <ConfigProblem message={e instanceof Error ? e.message : String(e)} />;
  }
  const [snap, deletions, access] = data;
  const n = snap.sessions.length;
  const consented = snap.sessions.filter((s) => s.hasConsent).length;
  const written = snap.sessions.filter((s) => s.consentMethod === "written").length;
  const research = snap.sessions.filter((s) => s.researchConsent).length;
  const audio = snap.sessions.filter((s) => s.audioTrainingConsent).length;

  return (
    <>
      <AdminHeader
        title="ความเป็นส่วนตัว"
        sub="ใครยินยอมอะไร อะไรถูกลบไปแล้ว และใครในทีมเปิดดูเนื้อหาจริงเมื่อไร — ใช้ตอบคำถามเรื่อง PDPA"
      />

      <StatGrid>
        <Stat label="ได้รับความยินยอมแล้ว" value={`${fmtNum(consented)} / ${fmtNum(n)}`} use={`ต้องครบทุกครอบครัวเสมอ ถ้าไม่ครบแปลว่ามีช่องโหว่ · ${fmtNum(written)} เป็นลายลักษณ์อักษร · ${fmtNum(n - written)} อัดเสียงไว้ (แบบเก่า)`} tone={consented === n ? "good" : "warn"} />
        <Stat label="ยอมให้ทีมอ่านเพื่อวิจัย" value={fmtPct(ratio(research, n))} use={`${fmtNum(research)} ครอบครัว · ขนาดกลุ่มตัวอย่างที่อ่านเนื้อหาได้`} />
        <Stat label="ยอมให้ใช้เสียงฝึก AI" value={fmtPct(ratio(audio, n))} use={`${fmtNum(audio)} ครอบครัว · คู่คำถิ่นจากครอบครัวเหล่านี้เท่านั้นที่ผูกกับเสียงได้`} />
        <Stat label="คำขอลบที่ทำไปแล้ว" value={fmtNum(deletions.length)} use="หลักฐานว่าปุ่มลืมทำงานจริง (แสดงล่าสุด 100 รายการ)" />
      </StatGrid>

      <Block title="บันทึกการลบ" use="พิสูจน์ได้ว่าลบจริง มีแค่จำนวนของที่ถูกลบ ไม่มีเนื้อหาที่ถูกลบ">
        {deletions.length === 0 ? (
          <Empty>ยังไม่มีครอบครัวกดลบเรื่องใด</Empty>
        ) : (
          <Table head={["เวลา", "คลิป", "เรื่องที่ดึงได้", "ย่อหน้า", "คู่คำถิ่น"]}>
            {deletions.map((d) => (
              <tr key={d.id}>
                <td>{fmtDate(d.createdAt)}</td>
                <td className="tabular-nums">{fmtNum(d.clipsRemoved)}</td>
                <td className="tabular-nums">{fmtNum(d.claimsRemoved)}</td>
                <td className="tabular-nums">{fmtNum(d.paragraphsRemoved)}</td>
                <td className="tabular-nums">{fmtNum(d.correctionsRemoved)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Block>

      <Block title="ใครเปิดดูเนื้อหาจริง" use="ตรวจย้อนได้ว่าทีมงานคนไหนเปิดอ่านเนื้อหาของครอบครัวใด เมื่อไร">
        {access.length === 0 ? (
          <Empty>ยังไม่มีใครในทีมเปิดดูเนื้อหาจริง</Empty>
        ) : (
          <Table head={["สิ่งที่เปิด", "เวลา", "ทีมงาน", "รหัสครอบครัว"]}>
            {access.map((a) => (
              <tr key={a.id}>
                <td className="max-w-52 text-earth-900">{a.viewed}</td>
                <td className="whitespace-nowrap">{fmtDate(a.createdAt)}</td>
                <td>{a.adminEmail}</td>
                <td className="font-mono text-sm">{a.sessionId ? a.sessionId.slice(0, 8) : "—"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Block>

      <Block title="เพิกถอนลิงก์หนังสือ" use="เมื่อครอบครัวขอให้ปิดลิงก์ที่เคยแชร์ไป (เช่น ส่งผิดกลุ่ม)">
        <RevokeForm />
      </Block>
    </>
  );
}
