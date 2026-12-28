import { requireAdmin } from "@/lib/admin";
import { adminSnapshot } from "@/lib/store";
import {
  callCostThb,
  failTable,
  fmtNum,
  fmtPct,
  metaList,
  parseRange,
  parseRegion,
  percentile,
  ratio,
  sinceOf,
  sumMeta,
  weekList,
  weekly,
} from "@/lib/analytics";
import { AdminHeader, Block, ConfigProblem, Empty, Filters, Stat, StatGrid, Table, WeekChart } from "@/components/admin";
import type { AppEvent } from "@/lib/types";

export const metadata = { title: "คุณภาพ AI — ดูแลระบบ" };

/**
 * คุณภาพ AI — ทุกตัวเลขเป็นรายสัปดาห์ เพื่อเทียบ "ก่อน/หลัง" แก้ prompt หรือเปลี่ยนโมเดลได้
 * วิธีใช้: แก้ prompt วันไหน จดไว้ แล้วดูว่าแท่งหลังวันนั้นดีขึ้นหรือแย่ลง
 */
export default async function AiPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; region?: string }>;
}) {
  const admin = await requireAdmin("/admin/ai");
  const sp = await searchParams;
  const range = parseRange(sp.range ?? "90");
  const region = parseRegion(sp.region);
  const since = sinceOf(range);

  let snap;
  try {
    snap = await adminSnapshot(admin, since);
  } catch (e) {
    return <ConfigProblem message={e instanceof Error ? e.message : String(e)} />;
  }

  const regionOfSession = new Map(snap.sessions.map((s) => [s.id, s.region]));
  const ev = snap.events.filter((e) => !region || e.region === region);
  const of = (t: AppEvent["type"]) => ev.filter((e) => e.type === t);
  const analyzeOk = of("analyze_ok");
  const composeOk = of("compose_ok");
  const chapterRegion = new Map(snap.chapters.map((c) => [c.id, regionOfSession.get(c.sessionId) ?? null]));
  const edits = snap.paragraphEdits.filter((e) => !region || chapterRegion.get(e.chapterId) === region);

  const weeks = weekList(since, ev.map((e) => e.createdAt));
  const W = <T,>(items: T[], date: (t: T) => string, v: (xs: T[]) => number | null) =>
    weekly(items, date, v, weeks);

  const weeksWithData = W(ev, (e) => e.createdAt, (xs) => xs.length || null).filter((w) => w.value !== null).length;

  const passRate = (xs: AppEvent[]) => ratio(sumMeta(xs, "claims_verified"), sumMeta(xs, "claims_total"));
  const dropRate = (xs: AppEvent[]) => {
    const drafted = sumMeta(xs, "paragraphs_drafted");
    return ratio(drafted - sumMeta(xs, "paragraphs_kept"), drafted);
  };
  const flagsPerChapter = (xs: AppEvent[]) => (xs.length ? sumMeta(xs, "flagged_sentences") / xs.length : null);
  const editedShare = (paragraphs: number, es: typeof edits) =>
    ratio(new Set(es.map((e) => `${e.chapterId}:${e.paragraphId}`)).size, paragraphs);
  const avgEdit = (es: typeof edits) =>
    es.length ? es.reduce((n, e) => n + e.editDistance, 0) / es.length : null;

  const aiCalls = [...analyzeOk, ...composeOk];
  const costPerMin = (calls: AppEvent[]) => {
    const costs = calls.map(callCostThb).filter((x): x is number => x !== null);
    const minutes = sumMeta(calls.filter((e) => e.type === "analyze_ok"), "audio_s") / 60;
    return costs.length && minutes > 0 ? costs.reduce((a, b) => a + b, 0) / minutes : null;
  };

  const lat = (xs: AppEvent[]) => metaList(xs, "latency_ms").map((ms) => ms / 1000);
  const fails = failTable(ev);
  const totalCalls = fails.reduce((n, r) => n + r.ok + r.fail, 0);

  if (analyzeOk.length + composeOk.length + fails.length === 0) {
    return (
      <>
        <AdminHeader title="คุณภาพ AI" sub="AI ถอดเสียงและเรียบเรียงได้ดีแค่ไหน และพลาดตรงไหน">
          <Filters path="/admin/ai" range={range} region={region} />
        </AdminHeader>
        <Empty>
          ยังไม่มีการเรียก AI ในช่วงนี้ ตัวเลขจะเริ่มขึ้นเมื่อครอบครัวอัดเสียงและเรียบเรียงบท
          (นับตั้งแต่วันที่เปิดระบบบันทึกการใช้งาน)
        </Empty>
      </>
    );
  }

  return (
    <>
      <AdminHeader title="คุณภาพ AI" sub="AI ถอดเสียงและเรียบเรียงได้ดีแค่ไหน และพลาดตรงไหน ดูเป็นรายสัปดาห์เพื่อเทียบก่อนและหลังแก้คำสั่ง AI">
        <Filters path="/admin/ai" range={range} region={region} />
      </AdminHeader>

      <StatGrid>
        <Stat
          label="ข้อความที่ตรวจผ่าน"
          value={fmtPct(passRate(analyzeOk))}
          use="ถ้าต่ำ แปลว่า AI แต่งถ้อยคำเกินเสียงจริง ต้องปรับคำสั่งถอดเสียง"
          tone={(passRate(analyzeOk) ?? 1) < 0.8 ? "warn" : "good"}
        />
        <Stat
          label="ย่อหน้าที่ถูกตัดเพราะไม่มีหลักฐาน"
          value={fmtPct(dropRate(composeOk))}
          use="ถ้าสูง แปลว่าคำสั่งเรียบเรียงทำให้ AI ชอบเขียนเกินข้อมูล"
          tone={(dropRate(composeOk) ?? 0) > 0.2 ? "warn" : "plain"}
        />
        <Stat
          label="ย่อหน้าที่ครอบครัวแก้"
          value={fmtPct(editedShare(sumMeta(composeOk, "paragraphs_kept"), edits))}
          use="ยิ่งต่ำยิ่งดี: ครอบครัวยอมรับสิ่งที่ AI เขียนโดยไม่ต้องแก้"
        />
        <Stat
          label="ต้นทุน AI ต่อนาทีเสียง"
          value={costPerMin(aiCalls) === null ? "—" : `${fmtNum(costPerMin(aiCalls), 2)} บาท`}
          use="ตั้งราคาแพ็กเกจและเลือกโมเดลที่คุ้มที่สุด (ประมาณจากปริมาณข้อความที่ส่งให้ AI)"
        />
      </StatGrid>

      {weeksWithData < 3 ? (
        <p className="mt-6 rounded-2xl bg-paper-200 px-4 py-3 text-earth-700">
          กราฟรายสัปดาห์จะขึ้นเมื่อมีข้อมูลครบ 3 สัปดาห์ ตอนนี้มี {fmtNum(weeksWithData)} สัปดาห์
        </p>
      ) : (
        <div className="grid gap-x-6 lg:grid-cols-2">
          <Block title="ข้อความที่ตรวจผ่าน" use="เทียบก่อนและหลังแก้คำสั่งถอดเสียง (ยิ่งสูงยิ่งดี)">
            <WeekChart label="อัตราตรวจผ่าน" format={(n) => fmtPct(n)} series={W(analyzeOk, (e) => e.createdAt, passRate)} />
          </Block>
          <Block title="ย่อหน้าที่ถูกตัดทิ้ง" use="เทียบก่อนและหลังแก้คำสั่งเรียบเรียง (ยิ่งต่ำยิ่งดี)">
            <WeekChart label="ย่อหน้าที่ถูกตัด" format={(n) => fmtPct(n)} series={W(composeOk, (e) => e.createdAt, dropRate)} />
          </Block>
          <Block title="ประโยคที่ต้องให้คนตรวจ ต่อบท" use="ไฮไลต์เหลืองที่ครอบครัวต้องดู ยิ่งมากยิ่งเหนื่อย">
            <WeekChart label="ประโยคที่ติดธง ต่อบท" format={(n) => fmtNum(n, 1)} series={W(composeOk, (e) => e.createdAt, flagsPerChapter)} />
          </Block>
          <Block title="ขนาดการแก้เฉลี่ย (ตัวอักษร)" use="แก้นิดเดียว = AI ใกล้เคียงแล้ว · แก้ยาว = AI เข้าใจผิด">
            <WeekChart label="ขนาดการแก้เฉลี่ย" format={(n) => fmtNum(n)} series={W(edits, (e) => e.createdAt, avgEdit)} />
          </Block>
          <Block title="ต้นทุนต่อนาทีเสียง (บาท)" use="ดูว่าการสลับโมเดลหรือแก้คำสั่ง AI ทำให้ค่าใช้จ่ายเปลี่ยนแค่ไหน">
            <WeekChart label="ต้นทุนต่อนาที" format={(n) => fmtNum(n, 2)} series={W(aiCalls, (e) => e.createdAt, costPerMin)} />
          </Block>
          <Block title="เวลาถอดเสียง (วินาที ค่ากลาง)" use="ถ้าช้าขึ้น ครอบครัวต้องนั่งรอนานขึ้นต่อหน้าผู้สูงอายุ">
            <WeekChart label="เวลาถอดเสียง" format={(n) => fmtNum(n, 1)} series={W(analyzeOk, (e) => e.createdAt, (xs) => percentile(lat(xs), 50))} />
          </Block>
        </div>
      )}

      <Block title="ความเร็ว" use="ดูว่าคนส่วนใหญ่รอนานแค่ไหน และครั้งที่ช้านานแค่ไหน">
        <Table head={["งาน", "จำนวนครั้ง", "ครึ่งหนึ่งเสร็จใน (วินาที)", "9 ใน 10 ครั้งเสร็จใน (วินาที)"]}>
          {[
            { label: "ถอดเสียง (ต่อคลิป)", xs: analyzeOk },
            { label: "เรียบเรียง (ต่อบท)", xs: composeOk },
          ].map((r) => (
            <tr key={r.label}>
              <td>{r.label}</td>
              <td className="tabular-nums">{fmtNum(r.xs.length)}</td>
              <td className="tabular-nums">{fmtNum(percentile(lat(r.xs), 50), 1)}</td>
              <td className="tabular-nums">{fmtNum(percentile(lat(r.xs), 90), 1)}</td>
            </tr>
          ))}
        </Table>
      </Block>

      <Block
        title="ความล้มเหลว แยกตามงานและโมเดล"
        use="ถ้าโมเดลไหนล้มบ่อย ให้สลับลำดับโมเดลสำรอง หรือแจ้งคนดูแลเว็บ"
      >
        {totalCalls === 0 ? (
          <Empty>ยังไม่มีการเรียก AI ในช่วงนี้</Empty>
        ) : (
          <Table head={["งาน", "โมเดล", "สำเร็จ", "ล้มเหลว", "หมดเวลา", "อัตราล้ม"]}>
            {fails.map((r) => (
              <tr key={`${r.route}${r.model}`}>
                <td>{r.route}</td>
                <td className="font-mono text-sm">{r.model}</td>
                <td className="tabular-nums">{fmtNum(r.ok)}</td>
                <td className="tabular-nums">{fmtNum(r.fail)}</td>
                <td className="tabular-nums">{fmtNum(r.timeout)}</td>
                <td className={r.fail / (r.ok + r.fail) > 0.1 ? "tabular-nums text-warn-500" : "tabular-nums"}>
                  {fmtPct(ratio(r.fail, r.ok + r.fail))}
                </td>
              </tr>
            ))}
          </Table>
        )}
        <p className="mt-3 text-sm text-earth-500">
          เมื่อล้มเหลว ระบบไม่รู้ว่าตกที่โมเดลตัวไหนในห่วงโซ่สำรอง จึงนับไว้ที่โมเดลหลัก
        </p>
      </Block>
    </>
  );
}
