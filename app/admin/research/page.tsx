import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { adminSnapshot, listTopics } from "@/lib/store";
import { REGION_LABEL, RELATION_LABEL, fmtDate, fmtNum, parseRegion, ratio, fmtPct } from "@/lib/analytics";
import { AdminHeader, Bars, Block, ConfigProblem, Empty, ExportCard, Pills, Stat, StatGrid, Table } from "@/components/admin";

export const metadata = { title: "ข้อมูลวิจัย — ดูแลระบบ" };

const FREQ_LABEL: Record<string, string> = {
  together: "อยู่บ้านเดียวกัน",
  weekly: "ทุกสัปดาห์",
  monthly: "เดือนละครั้ง",
  fewTimesAYear: "ปีละไม่กี่ครั้ง",
};

/**
 * ข้อมูลวิจัย — ตารางนี้มีเฉพาะครอบครัวที่ยอมให้วิจัย และไม่มีชื่อหรือข้อความใด ๆ
 * เนื้อหาจริงเปิดได้ทีละครอบครัว และทุกครั้งถูกบันทึกในหน้าความเป็นส่วนตัว
 */
export default async function ResearchPage({
  searchParams,
}: {
  searchParams: Promise<{ region?: string }>;
}) {
  const admin = await requireAdmin("/admin/research");
  const region = parseRegion((await searchParams).region);

  let data;
  try {
    data = await Promise.all([adminSnapshot(admin, null), listTopics()]);
  } catch (e) {
    return <ConfigProblem message={e instanceof Error ? e.message : String(e)} />;
  }
  const [snap, topics] = data;
  const titleOf = new Map(topics.map((t) => [t.id, t.title]));

  const sessions = snap.sessions.filter((s) => !region || s.region === region);
  const consented = sessions.filter((s) => s.researchConsent);
  const clipsOf = (id: string) => snap.clips.filter((c) => c.sessionId === id);

  // จำนวนเรื่องที่ตรวจผ่านต่อหัวข้อชีวิต (นับทุกครอบครัว เป็นตัวเลขรวม ไม่เปิดเนื้อหา)
  const claimsByTopic = new Map<string, number>();
  for (const s of sessions) {
    const n = clipsOf(s.id).reduce((a, c) => a + c.claims, 0);
    claimsByTopic.set(s.topic, (claimsByTopic.get(s.topic) ?? 0) + n);
  }

  const q = (r?: string) => (r ? `/admin/research?region=${r}` : "/admin/research");

  return (
    <>
      <AdminHeader title="ข้อมูลวิจัย" sub="ตัวแปรของครอบครัวที่ยอมให้วิจัย ไม่มีชื่อ ไม่มีข้อความ ใช้ทำงานวิจัย HCI และรายงานผล">
        <Pills
          label="ภาค"
          items={[
            { label: "ทุกภาค", href: q(), on: !region },
            ...(["central", "north", "northeast", "south"] as const).map((r) => ({
              label: REGION_LABEL[r],
              href: q(r),
              on: region === r,
            })),
          ]}
        />
      </AdminHeader>

      <StatGrid>
        <Stat label="ครอบครัวที่ยอมให้วิจัย" value={fmtNum(consented.length)} use="ขนาดกลุ่มตัวอย่างที่ใช้ในงานวิจัยได้จริง" />
        <Stat
          label="สัดส่วนที่ยอม"
          value={fmtPct(ratio(consented.length, sessions.length))}
          use="ถ้าต่ำ อาจต้องเขียนข้อความขอความยินยอมให้ชัดขึ้น"
        />
        <Stat
          label="นาทีเสียงของกลุ่มที่ยอม"
          value={fmtNum(consented.reduce((n, s) => n + clipsOf(s.id).reduce((a, c) => a + c.durationMs, 0), 0) / 60_000, 1)}
          use="ปริมาณข้อมูลที่วิเคราะห์ได้"
        />
        <Stat
          label="ยืนยันหนังสือแล้ว"
          value={fmtNum(consented.filter((s) => snap.chapters.some((c) => c.sessionId === s.id && c.approved)).length)}
          use="จำนวนครอบครัวในกลุ่มตัวอย่างที่ใช้แอปจนจบเส้นทาง"
        />
      </StatGrid>

      <Block title="เรื่องที่ตรวจผ่าน แยกตามหัวข้อชีวิต" use="ดูว่าหัวข้อไหนท่านเล่าได้มาก หัวข้อไหนควรเพิ่มคำถาม">
        {claimsByTopic.size === 0 ? (
          <Empty>ยังไม่มีข้อมูล</Empty>
        ) : (
          <Bars rows={[...claimsByTopic].map(([t, n]) => ({ label: titleOf.get(t) ?? t, value: n }))} />
        )}
      </Block>

      <Block title="ตัวแปรรายครอบครัว (เฉพาะที่ยอมให้วิจัย)" use="ใช้วิเคราะห์ว่าความถี่ที่ได้เจอท่าน ภาค หรือความสัมพันธ์ มีผลต่อการใช้แอปไหม">
        {consented.length === 0 ? (
          <Empty>ยังไม่มีครอบครัวที่ติ๊กยอมให้วิจัย</Empty>
        ) : (
          <>
          <p className="mb-3 rounded-xl bg-warn-200/50 px-3 py-2 text-sm text-warn-900">
            กด &quot;เปิดเนื้อหา&quot; แล้วระบบจะบันทึกอีเมลของคุณและเวลาที่เปิดทุกครั้ง
          </p>
          <Table head={["", "เริ่มเมื่อ", "ภาค", "ได้เจอท่าน", "ความสัมพันธ์", "หัวข้อ", "คลิป", "นาทีเสียง", "ยืนยันแล้ว"]}>
            {consented.map((s) => {
              const cl = clipsOf(s.id);
              return (
                <tr key={s.id}>
                  <td>
                    <Link
                      href={`/admin/research/${s.id}`}
                      className="inline-flex min-h-10 items-center whitespace-nowrap rounded-xl border border-paper-400 px-3 text-ink-700 transition hover:border-gold-400"
                    >
                      เปิดเนื้อหา
                    </Link>
                  </td>
                  <td className="whitespace-nowrap">{fmtDate(s.createdAt)}</td>
                  <td className="whitespace-nowrap">{s.region ? REGION_LABEL[s.region].replace("ภาค", "") : "—"}</td>
                  <td>{s.visitFrequency ? FREQ_LABEL[s.visitFrequency] : "—"}</td>
                  <td>{RELATION_LABEL[s.relationCategory]}</td>
                  <td className="whitespace-nowrap">{titleOf.get(s.topic) ?? s.topic}</td>
                  <td className="tabular-nums">{fmtNum(cl.length)}</td>
                  <td className="tabular-nums">{fmtNum(cl.reduce((n, c) => n + c.durationMs, 0) / 60_000, 1)}</td>
                  <td>{snap.chapters.some((c) => c.sessionId === s.id && c.approved) ? "ใช่" : "ยัง"}</td>
                </tr>
              );
            })}
          </Table>
          </>
        )}
      </Block>

      <Block title="ส่งออก" use="ส่งให้นักวิจัย ไฟล์ทุกไฟล์ใช้รหัสครอบครัวแทนชื่อ">
        <div className="grid gap-3 md:grid-cols-2">
          <ExportCard
            title="ตัวแปรรายครอบครัว"
            href="/api/admin/export?kind=sessions"
            rows={snap.sessions.filter((s) => s.researchConsent).length}
            includes="ภาค · ความถี่ที่ได้เจอ · หมวดความสัมพันธ์ · หัวข้อ · จำนวนคลิป · นาทีเสียง · ยืนยันแล้วไหม"
            excludes="ชื่อ ข้อความความสัมพันธ์ ลิงก์เสียง บทถอดเสียง อีเมล"
          />
          <ExportCard
            title="บทถอดเสียง"
            href="/api/admin/export?kind=transcripts"
            rows={snap.clips.filter((c) => snap.sessions.find((s) => s.id === c.sessionId)?.researchConsent).length}
            includes="หัวข้อ · ภาค · คำถาม · บทถอดเสียง (เฉพาะครอบครัวที่ยอมให้วิจัย)"
            excludes="ชื่อผู้เล่า ข้อความความสัมพันธ์ ลิงก์เสียง อีเมล"
            warning="⚠️ ในบทถอดเสียงอาจมีชื่อคนที่ท่านพูดถึงหลงอยู่ ตรวจและลบชื่อก่อนใช้ในรายงาน การดาวน์โหลดถูกบันทึกไว้"
          />
        </div>
      </Block>
    </>
  );
}
