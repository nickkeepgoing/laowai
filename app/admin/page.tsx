import Link from "next/link";
import { ArrowRight, Languages, MessageCircle, UserPlus } from "lucide-react";
import clsx from "clsx";
import { requireAdmin } from "@/lib/admin";
import { adminInbox, adminSnapshot } from "@/lib/store";
import {
  REGION_LABEL,
  biggestDrop,
  fmtNum,
  fmtPct,
  funnel,
  parseRange,
  sinceOf,
  totalsByRegion,
  weekList,
  weekly,
} from "@/lib/analytics";
import { AdminHeader, Block, ConfigProblem, Filters, Stat, StatGrid, Table, WeekChart } from "@/components/admin";

/**
 * ภาพรวม — เปิดมาเห็น "งานที่รอ" ก่อนตัวเลข
 * เหตุผลเดียวกับหน้าหลักของแอป: สิ่งที่คนเปิดหน้านี้อยากรู้คือ "วันนี้ต้องทำอะไร"
 */
export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const admin = await requireAdmin("/admin");
  const range = parseRange((await searchParams).range);
  const since = sinceOf(range);

  let data;
  try {
    data = await Promise.all([adminSnapshot(admin, since), adminInbox(admin)]);
  } catch (e) {
    return <ConfigProblem message={e instanceof Error ? e.message : String(e)} />;
  }
  const [snap, inbox] = data;

  const regions = totalsByRegion(snap, since);
  const total = regions.reduce(
    (t, r) => ({
      sessions: t.sessions + r.sessions,
      clips: t.clips + r.clips,
      audioMinutes: t.audioMinutes + r.audioMinutes,
      chapters: t.chapters + r.chapters,
      approved: t.approved + r.approved,
      corrections: t.corrections + r.corrections,
    }),
    { sessions: 0, clips: 0, audioMinutes: 0, chapters: 0, approved: 0, corrections: 0 }
  );
  const steps = funnel(snap, since);
  const worst = biggestDrop(steps);

  const sessionsInRange = snap.sessions.filter((x) => !since || x.createdAt >= since);
  const weeks = weekList(since, [...sessionsInRange.map((x) => x.createdAt), ...snap.clips.map((c) => c.createdAt)]);

  return (
    <>
      <AdminHeader
        title={inbox.pendingCorrections + inbox.unreadFeedback > 0 ? "มีงานรอคุณอยู่" : "ภาพรวมของระบบ"}
        sub="ตัวเลขทั้งหมดนับรวมทุกครอบครัว ไม่มีชื่อใครอยู่ในหน้านี้"
      >
        <Filters path="/admin" range={range} />
        {admin.owner && (
          <Link
            href="/admin/team"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-paper-400 bg-paper-50 px-5 font-medium text-earth-900 transition hover:border-ink-700"
          >
            <UserPlus size={18} aria-hidden /> เพิ่มเพื่อนเป็นแอดมิน
          </Link>
        )}
      </AdminHeader>

      <div className="grid gap-3 sm:grid-cols-2">
        <TaskCard
          href="/admin/dialect"
          icon={<Languages size={22} aria-hidden />}
          count={inbox.pendingCorrections}
          label="คู่คำถิ่นรอตรวจ"
          action="เริ่มตรวจ"
          dark
        />
        <TaskCard
          href="/admin/feedback"
          icon={<MessageCircle size={22} aria-hidden />}
          count={inbox.unreadFeedback}
          label="ความเห็นใหม่จากผู้ใช้"
          action="อ่านความเห็น"
        />
      </div>

      <div className="mt-6">
        <StatGrid>
          <Stat
            label="บัญชีผู้ใช้ทั้งหมด"
            value={fmtNum(snap.accounts)}
            use="ดูว่ามีครอบครัวสมัครใช้กี่บ้าน (นับทุกช่วงเวลา)"
          />
          <Stat
            label="ผู้เล่า (เริ่มในช่วงนี้)"
            value={fmtNum(total.sessions)}
            use="ดูว่าแอปถูกใช้มากขึ้นหรือน้อยลง"
          />
          <Stat
            label="เสียงที่อัดไว้ (นาที)"
            value={fmtNum(total.audioMinutes, 1)}
            use="ประมาณค่า AI และพื้นที่เก็บเสียง"
          />
          <Stat
            label="หนังสือที่ครอบครัวยืนยัน"
            value={fmtNum(total.approved)}
            use="ตัวชี้วัดหลัก: ครอบครัวได้หนังสือจริงกี่เล่ม"
            tone={total.approved > 0 ? "good" : "plain"}
          />
        </StatGrid>
      </div>

      <Block
        title="เส้นทางของครอบครัว"
        use="หาว่าครอบครัวเลิกกลางทางที่ขั้นไหนมากที่สุด แล้วแก้หน้าจอขั้นนั้นก่อน"
      >
        {steps[0].count === 0 ? (
          <p className="text-earth-700">ยังไม่มีผู้เล่าที่เริ่มในช่วงนี้</p>
        ) : (
          <ol className="space-y-2">
            {steps.map((st) => {
              const w = steps[0].count ? (st.count / steps[0].count) * 100 : 0;
              const isWorst = st.key === worst;
              return (
                <li key={st.key}>
                  {st.rate !== null && (
                    <p className={clsx("py-1 pl-4 text-sm", isWorst ? "font-medium text-warn-500" : "text-earth-500")}>
                      ↓ ไปต่อ {fmtPct(st.rate)}
                      {isWorst && " — หลุดมากที่สุดตรงนี้"}
                    </p>
                  )}
                  <div className="flex items-center gap-3">
                    <div className="relative h-12 flex-1 overflow-hidden rounded-2xl bg-paper-200">
                      <div
                        className={clsx("absolute inset-y-0 left-0 rounded-2xl", isWorst ? "bg-warn-200" : "bg-gold-200")}
                        style={{ width: `${Math.max(w, 2)}%` }}
                      />
                      <span className="relative flex h-full items-center px-4 text-earth-900">{st.label}</span>
                    </div>
                    <span className="w-14 text-right font-serif text-2xl tabular-nums text-earth-900">
                      {fmtNum(st.count)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <p className="mt-4 text-sm text-earth-500">
          ขั้น &quot;มีคนเปิดอ่าน&quot; เริ่มนับตั้งแต่วันที่เปิดระบบบันทึกการใช้งาน ครอบครัวที่ใช้ก่อนหน้านั้นจะไม่ถูกนับในขั้นนี้
        </p>
      </Block>

      <div className="grid gap-x-6 lg:grid-cols-2">
        <Block title="ผู้เล่าใหม่ต่อสัปดาห์" use="ดูผลของการประชาสัมพันธ์หรือการไปออกบูธ">
          <WeekChart
            label="ผู้เล่าใหม่"
            series={weekly(sessionsInRange, (x) => x.createdAt, (xs) => xs.length, weeks)}
          />
        </Block>
        <Block title="คลิปเสียงต่อสัปดาห์" use="ดูว่าครอบครัวกลับมาเล่าต่อหรือเล่าครั้งเดียวแล้วหาย">
          <WeekChart label="คลิปเสียง" series={weekly(snap.clips, (x) => x.createdAt, (xs) => xs.length, weeks)} />
        </Block>
      </div>

      <Block
        title="ตัวเลขทั้งระบบ แยกตามภาค"
        use="รู้ว่าภาคไหนยังมีข้อมูลน้อย ต้องไปชวนครอบครัวภาคนั้นเพิ่ม เพื่อให้ AI ฟังภาษาถิ่นได้ทุกภาค"
      >
        <Table head={["ภาค", "ผู้เล่า", "คลิป", "นาทีเสียง", "บท", "ยืนยันแล้ว", "คู่คำถิ่น"]}>
          {regions.map((r) => (
            <tr key={r.region}>
              <td>{r.region === "unknown" ? "ไม่ได้ระบุ" : REGION_LABEL[r.region].replace("ภาค", "")}</td>
              <td className="tabular-nums">{fmtNum(r.sessions)}</td>
              <td className="tabular-nums">{fmtNum(r.clips)}</td>
              <td className="tabular-nums">{fmtNum(r.audioMinutes, 1)}</td>
              <td className="tabular-nums">{fmtNum(r.chapters)}</td>
              <td className="tabular-nums">{fmtNum(r.approved)}</td>
              <td className="tabular-nums">{fmtNum(r.corrections)}</td>
            </tr>
          ))}
          <tr className="font-medium">
            <td>รวม</td>
            <td className="tabular-nums">{fmtNum(total.sessions)}</td>
            <td className="tabular-nums">{fmtNum(total.clips)}</td>
            <td className="tabular-nums">{fmtNum(total.audioMinutes, 1)}</td>
            <td className="tabular-nums">{fmtNum(total.chapters)}</td>
            <td className="tabular-nums">{fmtNum(total.approved)}</td>
            <td className="tabular-nums">{fmtNum(total.corrections)}</td>
          </tr>
        </Table>
      </Block>
    </>
  );
}

function TaskCard({
  href,
  icon,
  count,
  label,
  action,
  dark = false,
}: {
  href: string;
  icon: React.ReactNode;
  count: number;
  label: string;
  action: string;
  dark?: boolean;
}) {
  const on = dark && count > 0;
  return (
    <Link
      href={href}
      className={clsx(
        "flex flex-col rounded-3xl border p-5 transition",
        on
          ? "border-ink-800 bg-ink-800 text-mist-100 hover:bg-ink-700"
          : "border-paper-300 bg-paper-50 text-earth-800 hover:border-gold-400"
      )}
    >
      <div className="flex items-start justify-between">
        <span className={on ? "text-gold-300" : "text-gold-500"}>{icon}</span>
        <span className={clsx("font-serif text-4xl tabular-nums", on ? "text-paper-50" : "text-earth-900")}>
          {fmtNum(count)}
        </span>
      </div>
      <span className={clsx("mt-2 text-lg", on ? "text-paper-50" : "text-earth-900")}>{label}</span>
      <span className={clsx("mt-3 inline-flex items-center gap-1.5", on ? "text-gold-300" : "text-ink-700")}>
        {count > 0 ? action : "ไม่มีงานค้าง"} <ArrowRight size={16} aria-hidden />
      </span>
    </Link>
  );
}
