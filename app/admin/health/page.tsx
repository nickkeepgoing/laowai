import { requireAdmin } from "@/lib/admin";
import { SITE_URL } from "@/lib/env";
import { adminSnapshot, adminStorageBytes } from "@/lib/store";
import { fmtDate, fmtNum, fmtPct, parseRange, sinceOf, weekList, weekly } from "@/lib/analytics";
import { AdminHeader, Block, ConfigProblem, Empty, Filters, Stat, StatGrid, Table, WeekChart } from "@/components/admin";
import type { AppEvent } from "@/lib/types";

export const metadata = { title: "สุขภาพระบบ — ดูแลระบบ" };

const ERROR_LABEL: Record<string, string> = {
  timeout: "ใช้เวลานานเกินกำหนด",
  ai_busy: "ผู้ให้บริการ AI ไม่ว่าง",
  bad_ai_json: "AI ตอบกลับผิดรูปแบบ",
  upload_failed: "อัปโหลดเสียงไม่สำเร็จ",
  error: "ข้อผิดพลาดอื่น",
};
const ROUTE_LABEL: Partial<Record<AppEvent["type"], string>> = {
  analyze_fail: "ถอดเสียง",
  compose_fail: "เรียบเรียงบท",
};

/** สุขภาพระบบ — ครอบครัวเจอ error ตรงไหน บ่อยแค่ไหน และพื้นที่เก็บเสียงใกล้เต็มหรือยัง */
export default async function HealthPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const admin = await requireAdmin("/admin/health");
  const range = parseRange((await searchParams).range ?? "7");
  const since = sinceOf(range);

  let data;
  try {
    data = await Promise.all([adminSnapshot(admin, since), adminStorageBytes(admin)]);
  } catch (e) {
    return <ConfigProblem message={e instanceof Error ? e.message : String(e)} />;
  }
  const [snap, bytes] = data;
  const fails = snap.events
    .filter((e) => e.type === "analyze_fail" || e.type === "compose_fail")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const timeouts = fails.filter((e) => e.meta.error_code === "timeout").length;
  const calls = snap.events.filter((e) => /^(analyze|compose)_(ok|fail)$/.test(e.type)).length;

  // เกณฑ์เดียวกับที่เขียนไว้ในการ์ด: ล้มเกิน 1 ใน 10 = ต้องรีบดู
  const rate = calls ? fails.length / calls : 0;
  const status =
    calls === 0
      ? { ok: true, text: "ยังไม่มีการเรียก AI ในช่วงนี้ จึงยังบอกไม่ได้ว่ามีปัญหาไหม" }
      : rate > 0.1
        ? { ok: false, text: `มีปัญหา: ล้มเหลว ${fmtPct(rate)} ของการเรียก AI ส่งหน้านี้ให้คนดูแลเว็บดู` }
        : { ok: true, text: fails.length ? `ปกติ: ล้มเหลว ${fmtPct(rate)} อยู่ในเกณฑ์ที่รับได้` : "ปกติ: ไม่มีครั้งไหนล้มเหลว" };

  return (
    <>
      <AdminHeader title="สุขภาพระบบ" sub="ครอบครัวเจอปัญหาตรงไหนบ้าง ถ้าตัวเลขพุ่งขึ้นผิดปกติ ให้แจ้งคนดูแลเว็บ">
        <Filters path="/admin/health" range={range} />
      </AdminHeader>

      <p
        role="status"
        className={`mb-6 rounded-2xl px-5 py-4 text-lg font-medium ${
          status.ok ? (calls ? "bg-verified-400/20 text-earth-900" : "bg-paper-200 text-earth-700") : "bg-warn-200 text-warn-900"
        }`}
      >
        {status.text}
      </p>

      {SITE_URL.includes("localhost") && (
        <p role="alert" className="mb-6 rounded-2xl bg-warn-200 px-5 py-4 text-warn-900">
          ยังไม่ได้ตั้งที่อยู่เว็บจริง (NEXT_PUBLIC_SITE_URL) ลิงก์แชร์และ QR ในหนังสือจะเปิดไม่ได้ ให้คนดูแลเว็บแก้ก่อนพิมพ์เล่ม
        </p>
      )}

      <StatGrid>
        <Stat label="ครั้งที่ล้มเหลว" value={fmtNum(fails.length)} use={`จาก ${fmtNum(calls)} ครั้งที่เรียก AI · ถ้าเกิน 1 ใน 10 ต้องรีบดู`} tone={calls && fails.length / calls > 0.1 ? "warn" : "plain"} />
        <Stat label="หมดเวลา" value={fmtNum(timeouts)} use="คลิปยาวเกินหรือ AI ช้า ครอบครัวต้องอัดใหม่ให้สั้นลง" tone={timeouts > 0 ? "warn" : "plain"} />
        <Stat
          label="พื้นที่เก็บเสียงที่ใช้"
          value={bytes === null ? "—" : `${fmtNum(bytes / 1024 / 1024, 1)} MB`}
          use="วางแผนค่าพื้นที่เก็บข้อมูล (Supabase แพ็กเกจฟรีได้ 1 GB)"
        />
        <Stat label="ผู้ใช้ส่งความเห็น" value={fmtNum(snap.feedback.length)} use="ถ้า error เยอะแต่ไม่มีใครบ่น อาจเพราะผู้ใช้เลิกใช้ไปแล้ว" />
      </StatGrid>

      <Block title="ความล้มเหลวรายสัปดาห์" use="ดูว่าปัญหาเกิดเป็นช่วง (ผู้ให้บริการล่ม) หรือเกิดต่อเนื่อง (โค้ดมีปัญหา)">
        <WeekChart label="ครั้งที่ล้มเหลว" series={weekly(fails, (e) => e.createdAt, (xs) => xs.length, weekList(since, fails.map((e) => e.createdAt)))} />
      </Block>

      <Block title="ปัญหาล่าสุด" use="ใช้บอกคนดูแลเว็บว่าเกิดอะไร ที่ไหน เมื่อไร (ไม่มีข้อความของผู้ใช้)">
        {fails.length === 0 ? (
          <Empty>ไม่มีปัญหาในช่วงนี้</Empty>
        ) : (
          <Table head={["เวลา", "งาน", "ปัญหา", "รหัส", "ใช้เวลา (วินาที)"]}>
            {fails.slice(0, 50).map((e) => (
              <tr key={e.id}>
                <td>{fmtDate(e.createdAt)}</td>
                <td>{ROUTE_LABEL[e.type] ?? e.type}</td>
                <td>{ERROR_LABEL[String(e.meta.error_code)] ?? "ไม่ทราบ"}</td>
                <td className="font-mono text-sm">{String(e.meta.error_code ?? "—")}</td>
                <td className="tabular-nums">{fmtNum(Number(e.meta.latency_ms ?? 0) / 1000, 1)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Block>
    </>
  );
}
