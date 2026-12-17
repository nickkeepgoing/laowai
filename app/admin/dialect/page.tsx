import { requireAdmin } from "@/lib/admin";
import { adminCorrections } from "@/lib/store";
import { REGION_LABEL, fmtDate, fmtNum, parseRegion } from "@/lib/analytics";
import { AdminHeader, Block, ConfigProblem, Empty, ExportCard, Pills, Stat, StatGrid, Table } from "@/components/admin";
import type { CorrectionStatus } from "@/lib/types";
import ReviewQueue from "./ReviewQueue";

export const metadata = { title: "คลังคำถิ่น — ดูแลระบบ" };

const STATUS: { id: CorrectionStatus; label: string }[] = [
  { id: "pending", label: "รอตรวจ" },
  { id: "accepted", label: "รับแล้ว" },
  { id: "rejected", label: "ปัดตก" },
];

/**
 * คลังคำถิ่น — คู่ "AI ถอดว่า → ครอบครัวแก้เป็น" คือวัตถุดิบฝึก AI ภาษาถิ่น
 * ต้องมีคนในทีมกดรับก่อน เพราะครอบครัวอาจแก้ผิด (พิมพ์ผิด หรือเขียนใหม่ทั้งประโยค)
 */
export default async function DialectPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; region?: string }>;
}) {
  const admin = await requireAdmin("/admin/dialect");
  const sp = await searchParams;
  const status = STATUS.some((s) => s.id === sp.status) ? (sp.status as CorrectionStatus) : "pending";
  const region = parseRegion(sp.region);

  let all;
  try {
    all = await adminCorrections(admin);
  } catch (e) {
    return <ConfigProblem message={e instanceof Error ? e.message : String(e)} />;
  }

  const inRegion = all.filter((c) => !region || c.region === region);
  const shown = inRegion.filter((c) => c.status === status).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const count = (s: CorrectionStatus) => inRegion.filter((c) => c.status === s).length;
  const accepted = all.filter((c) => c.status === "accepted");
  const audioReady = all.filter((c) => c.status !== "rejected" && c.audioConsent && c.clipId).length;

  // คำที่ถูกแก้บ่อยที่สุด = รายการคำที่ AI ต้องเรียนก่อน (ไม่นับคู่ที่ถูกปัดตก)
  const freq = new Map<string, { asr: string; human: string; region: string; n: number }>();
  for (const c of inRegion.filter((x) => x.status !== "rejected")) {
    const k = `${c.region}|${c.asrText.trim()}|${c.humanText.trim()}`;
    const row = freq.get(k) ?? {
      asr: c.asrText.trim(),
      human: c.humanText.trim(),
      region: c.region ? REGION_LABEL[c.region] : "ไม่ระบุ",
      n: 0,
    };
    row.n++;
    freq.set(k, row);
  }
  const top = [...freq.values()].sort((a, b) => b.n - a.n).slice(0, 20);

  const href = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ status, region: region ?? undefined, ...patch })) if (v) q.set(k, v);
    return `/admin/dialect?${q}`;
  };

  return (
    <>
      <AdminHeader title="คลังคำถิ่น" sub="ตรวจคำที่ครอบครัวแก้ให้ AI แล้วส่งออกไปฝึก AI ให้ฟังภาษาถิ่นเข้าใจขึ้น">
        <Pills
          label="ภาค"
          items={[
            { label: "ทุกภาค", href: href({ region: undefined }), on: !region },
            ...(["central", "north", "northeast", "south"] as const).map((r) => ({
              label: REGION_LABEL[r],
              href: href({ region: r }),
              on: region === r,
            })),
          ]}
        />
      </AdminHeader>

      <StatGrid>
        <Stat label="รอตรวจ" value={fmtNum(count("pending"))} use="งานที่ทีมต้องทำ ยิ่งค้างน้อย ข้อมูลยิ่งพร้อมใช้" />
        <Stat label="รับแล้ว" value={fmtNum(count("accepted"))} use="จำนวนคู่ที่พร้อมส่งออกไปฝึก AI" tone={count("accepted") > 0 ? "good" : "plain"} />
        <Stat label="ผูกกับเสียงได้" value={fmtNum(audioReady)} use="คู่ที่ครอบครัวยอมให้ใช้เสียงฝึก AI ด้วย มีค่าที่สุดสำหรับการฝึก" />
        <Stat label="ปัดตก" value={fmtNum(count("rejected"))} use="ถ้าสูงมาก ช่องแก้คำในหน้าตรวจอาจทำให้ครอบครัวเข้าใจผิด" />
      </StatGrid>

      <Block title="ตรวจคู่คำถิ่น" use="รับ = คู่นี้ถูกต้อง ใช้ฝึก AI ได้ · ปัดตก = พิมพ์ผิดหรือไม่ใช่คำถิ่น">
        <div className="mb-4">
          <Pills
            label="สถานะ"
            items={STATUS.map((s) => ({ label: `${s.label} ${fmtNum(count(s.id))}`, href: href({ status: s.id }), on: s.id === status }))}
          />
        </div>
        <ReviewQueue
          key={`${status}-${region}`}
          reviewing={status === "pending"}
          items={shown.map((c) => ({
            id: c.id,
            asrText: c.asrText,
            humanText: c.humanText,
            regionLabel: c.region ? REGION_LABEL[c.region] : "ไม่ระบุภาค",
            date: fmtDate(c.createdAt),
            audio: c.audioConsent && Boolean(c.clipId),
          }))}
        />
      </Block>

      <Block
        title="คำที่ถูกแก้บ่อยที่สุด"
        use="รายการคำที่ AI ฟังผิดซ้ำ ๆ ใช้เป็นรายการคำศัพท์ตั้งต้นสำหรับฝึก AI ภาษาถิ่นของแต่ละภาค"
      >
        {top.length === 0 ? (
          <Empty>ยังไม่มีคู่คำถิ่น</Empty>
        ) : (
          <Table head={["AI ถอดว่า", "ครอบครัวแก้เป็น", "ภาค", "จำนวนครั้ง"]}>
            {top.map((r) => (
              <tr key={`${r.region}${r.asr}${r.human}`}>
                <td className="text-earth-700">{r.asr}</td>
                <td className="font-serif text-lg text-earth-900">{r.human}</td>
                <td>{r.region}</td>
                <td className="tabular-nums">{fmtNum(r.n)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Block>

      <Block title="ส่งออกคู่ที่รับแล้ว" use="ส่งให้ทีมที่ฝึกโมเดลภาษาถิ่น">
        <div className="grid gap-3 md:grid-cols-2">
          <ExportCard
            title="ตาราง (CSV)"
            href="/api/admin/export?kind=dialect&format=csv"
            rows={accepted.length}
            includes="คำที่ AI ถอด · คำที่แก้ · ภาค · รหัสคลิป (เฉพาะที่ยอมให้ใช้เสียง)"
            excludes="ชื่อ ความสัมพันธ์ ลิงก์เสียง อีเมล"
          />
          <ExportCard
            title="สำหรับฝึกโมเดล (JSONL)"
            note="สำหรับโปรแกรมฝึก AI เปิดใน Excel ไม่ได้"
            href="/api/admin/export?kind=dialect&format=jsonl"
            rows={accepted.length}
            includes="ข้อมูลชุดเดียวกัน 1 บรรทัดต่อ 1 คู่"
            excludes="ชื่อ ความสัมพันธ์ ลิงก์เสียง อีเมล"
          />
        </div>
      </Block>
    </>
  );
}
