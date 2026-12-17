import { requireAdmin } from "@/lib/admin";
import { adminListBank, adminSnapshot, listTopics } from "@/lib/store";
import { fmtNum, fmtPct, metaList, parseRange, ratio, sinceOf } from "@/lib/analytics";
import { AdminHeader, Bars, Block, ConfigProblem, Empty, Filters, Pills, Table } from "@/components/admin";
import QuestionEditor from "./QuestionEditor";

export const metadata = { title: "คำถาม — ดูแลระบบ" };

type Row = {
  id: string;
  text: string;
  topic: string;
  hidden: boolean;
  asked: number;
  avgSeconds: number | null;
  avgClaims: number | null;
  skipRate: number | null;
};

const SORTS = [
  { id: "skip", label: "ถูกข้ามบ่อย" },
  { id: "claims", label: "ได้เรื่องน้อย" },
  { id: "short", label: "คำตอบสั้น" },
  { id: "asked", label: "ถามบ่อย" },
] as const;

/**
 * คำถาม — หาคำถามที่อ่อน แล้วแก้ได้ในหน้าเดียวกัน
 * คำถามที่ดีคือคำถามที่ท่านเล่ายาว และ AI ดึงเรื่องที่ตรวจสอบได้ออกมาได้มาก
 */
export default async function QuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; sort?: string }>;
}) {
  const admin = await requireAdmin("/admin/questions");
  const sp = await searchParams;
  const range = parseRange(sp.range ?? "all");
  const sort = SORTS.some((s) => s.id === sp.sort) ? sp.sort! : "skip";

  let data;
  try {
    data = await Promise.all([adminSnapshot(admin, sinceOf(range)), adminListBank(admin), listTopics()]);
  } catch (e) {
    return <ConfigProblem message={e instanceof Error ? e.message : String(e)} />;
  }
  const [snap, bank, topics] = data;

  const asked = snap.events.filter((e) => e.type === "question_asked");
  const answers = snap.events.filter((e) => e.type === "analyze_ok");
  const skipped = snap.events.filter((e) => e.type === "question_skipped");
  const qid = (e: { meta: Record<string, unknown> }) => String(e.meta.question_id ?? "");
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

  const rows: Row[] = bank.map((q) => {
    const a = asked.filter((e) => qid(e) === q.id).length;
    const ans = answers.filter((e) => qid(e) === q.id);
    const sk = skipped.filter((e) => qid(e) === q.id).length;
    return {
      id: q.id,
      text: q.text,
      topic: q.topic,
      hidden: q.hidden,
      asked: a,
      avgSeconds: avg(metaList(ans, "audio_s")),
      avgClaims: avg(metaList(ans, "claims_verified")),
      skipRate: ratio(sk, a + sk),
    };
  });
  const key: Record<string, (r: Row) => number> = {
    skip: (r) => -(r.skipRate ?? -1),
    claims: (r) => r.avgClaims ?? Infinity,
    short: (r) => r.avgSeconds ?? Infinity,
    asked: (r) => -r.asked,
  };
  const used = rows.filter((r) => r.asked > 0 || (r.skipRate ?? 0) > 0).sort((a, b) => key[sort](a) - key[sort](b));

  const bySource = (s: string) => asked.filter((e) => e.meta.source === s).length;
  const titleOf = new Map(topics.map((t) => [t.id, t.title]));

  return (
    <>
      <AdminHeader title="คำถาม" sub="คำถามข้อไหนได้เรื่องเล่าดี ข้อไหนถูกข้าม แล้วแก้ชุดคำถามได้ทันทีด้านล่าง">
        <Filters path="/admin/questions" range={range} params={{ sort }} />
      </AdminHeader>

      <Block
        title="คำถามมาจากไหน"
        use="ถ้าหลานใช้คำถามที่ AI เสนอบ่อย แปลว่า AI ช่วยได้จริง ถ้าแทบไม่ใช้ ควรปรับคำสั่งที่ให้ AI คิดคำถาม"
      >
        {asked.length === 0 ? (
          <Empty>ยังไม่มีการถามในช่วงนี้</Empty>
        ) : (
          <Bars
            rows={[
              { label: "จากชุดคำถาม", value: bySource("bank") },
              { label: "AI เสนอให้", value: bySource("ai_suggested") },
              { label: "หลานคิดเอง", value: bySource("custom") },
            ]}
          />
        )}
      </Block>

      <Block
        title="ผลของแต่ละคำถาม"
        use="เรียงหาคำถามที่อ่อน แล้วแก้ถ้อยคำ ซ่อน หรือย้ายไปไว้ท้ายหัวข้อ"
      >
        <div className="mb-4">
          <Pills
            label="เรียงตาม"
            items={SORTS.map((s) => ({
              label: s.label,
              href: `/admin/questions?range=${range}&sort=${s.id}`,
              on: s.id === sort,
            }))}
          />
        </div>
        {used.length === 0 ? (
          <Empty>
            {range === "all"
              ? "ยังไม่มีคำถามจากชุดที่ถูกถาม ผลจะขึ้นเมื่อครอบครัวเริ่มอัดเสียง"
              : "ยังไม่มีคำถามจากชุดที่ถูกถามในช่วงนี้ ลองเลือกช่วงเวลา \"ทั้งหมด\""}
          </Empty>
        ) : (
          <Table head={["คำถาม", "หัวข้อ", "ถาม (ครั้ง)", "ท่านเล่าเฉลี่ย (วินาที)", "เรื่องที่ตรวจผ่าน/คำตอบ", "ถูกข้าม"]}>
            {used.map((r) => (
              <tr key={r.id}>
                <td className="max-w-md">
                  {r.text}
                  {r.hidden && <span className="ml-1 text-sm text-earth-500">(ซ่อนอยู่)</span>}
                </td>
                <td>{titleOf.get(r.topic) ?? r.topic}</td>
                <td className="tabular-nums">{fmtNum(r.asked)}</td>
                <td className="tabular-nums">{fmtNum(r.avgSeconds)}</td>
                <td className="tabular-nums">{fmtNum(r.avgClaims, 1)}</td>
                <td className={(r.skipRate ?? 0) > 0.3 ? "tabular-nums text-warn-500" : "tabular-nums"}>
                  {fmtPct(r.skipRate)}
                </td>
              </tr>
            ))}
          </Table>
        )}
        <p className="mt-3 text-sm text-earth-500">
          &quot;ถูกข้าม&quot; = หลานกดไปข้ออื่นโดยไม่ได้อัดข้อนี้ · นับเฉพาะคำถามจากชุด คำถามที่หลานพิมพ์เองไม่ถูกเก็บข้อความ
        </p>
      </Block>

      <Block title="แก้ชุดคำถาม" use="ครอบครัวจะเห็นการเปลี่ยนแปลงทันทีตอนเริ่มสัมภาษณ์ครั้งถัดไป">
        <QuestionEditor topics={topics.map(({ id, title, icon }) => ({ id, title, icon }))} questions={bank} />
      </Block>
    </>
  );
}

