import clsx from "clsx";
import { requireAdmin } from "@/lib/admin";
import { adminFeedbackList } from "@/lib/store";
import { fmtDate, fmtNum, parseRange, sinceOf, weekList, weekly } from "@/lib/analytics";
import { AdminHeader, Block, ConfigProblem, Empty, Filters, Pills, Stat, StatGrid, WeekChart } from "@/components/admin";
import MarkRead from "./MarkRead";

export const metadata = { title: "ความเห็นผู้ใช้ — ดูแลระบบ" };

const PAGE_LABEL: Record<string, string> = { library: "หน้าคลัง", review: "หลังยืนยันบท", other: "อื่น ๆ" };

/** ความเห็นผู้ใช้ — อ่านทุกข้อความ แล้วกดว่าอ่านแล้ว คะแนนรายสัปดาห์บอกว่าแก้แล้วดีขึ้นไหม */
export default async function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; show?: string }>;
}) {
  const admin = await requireAdmin("/admin/feedback");
  const sp = await searchParams;
  const range = parseRange(sp.range ?? "all");
  const show = sp.show === "all" ? "all" : "unread";
  const since = sinceOf(range);

  let list;
  try {
    list = await adminFeedbackList(admin, since);
  } catch (e) {
    return <ConfigProblem message={e instanceof Error ? e.message : String(e)} />;
  }
  const rated = list.filter((f) => f.rating !== null);
  const avg = (xs: typeof list) => {
    const r = xs.filter((f) => f.rating !== null);
    return r.length ? r.reduce((n, f) => n + (f.rating ?? 0), 0) / r.length : null;
  };
  const shown = show === "all" ? list : list.filter((f) => !f.read);
  const unread = list.filter((f) => !f.read).length;

  return (
    <>
      <AdminHeader title="ความเห็นผู้ใช้" sub={"ข้อความจากกล่อง \"อยากให้ปรับปรุงอะไร\" ในแอป ไม่มีชื่อผู้ส่ง"}>
        <Filters path="/admin/feedback" range={range} params={{ show }} />
      </AdminHeader>

      <Block title="ข้อความ">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Pills
            label="แสดง"
            items={[
              { label: `ยังไม่อ่าน ${fmtNum(unread)}`, href: `/admin/feedback?range=${range}&show=unread`, on: show === "unread" },
              { label: "ทั้งหมด", href: `/admin/feedback?range=${range}&show=all`, on: show === "all" },
            ]}
          />
          {unread > 1 && <MarkRead read={false} />}
        </div>
        {shown.length === 0 ? (
          <Empty>{list.length === 0 ? "ยังไม่มีความเห็นเข้ามาในช่วงนี้" : "อ่านครบทุกข้อความแล้ว"}</Empty>
        ) : (
          <ul className="space-y-3">
            {shown.map((f) => (
              <li
                key={f.id}
                className={clsx(
                  "flex flex-wrap items-start gap-4 rounded-2xl border p-4",
                  f.read ? "border-paper-300 bg-paper-50" : "border-gold-400 bg-gold-200/30"
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-gold-500" aria-label={f.rating ? `${f.rating} ดาว` : "ไม่ได้ให้คะแนน"}>
                    {f.rating ? "★".repeat(f.rating) + "☆".repeat(5 - f.rating) : <span className="text-earth-500">ไม่ได้ให้คะแนน</span>}
                  </p>
                  {f.text && <p className="mt-1 whitespace-pre-wrap text-lg leading-relaxed text-earth-900">{f.text}</p>}
                  <p className="mt-1 text-sm text-earth-500">
                    {PAGE_LABEL[f.page] ?? f.page} · {fmtDate(f.createdAt)}
                  </p>
                </div>
                <MarkRead id={f.id} read={f.read} />
              </li>
            ))}
          </ul>
        )}
      </Block>

      <div className="mt-6">
        <StatGrid>
          <Stat label="ยังไม่ได้อ่าน" value={fmtNum(unread)} use="งานที่ทีมต้องอ่าน" tone={unread > 0 ? "warn" : "plain"} />
          <Stat label="คะแนนเฉลี่ย (เต็ม 5)" value={fmtNum(avg(list), 1)} use="ความพอใจโดยรวม ถ้าตกลงหลังปล่อยฟีเจอร์ใหม่ ให้กลับไปดู" />
          <Stat label="จำนวนที่ให้คะแนน" value={fmtNum(rated.length)} use="ถ้าน้อยมาก คะแนนเฉลี่ยยังเชื่อไม่ได้" />
          <Stat label="ข้อความทั้งหมด" value={fmtNum(list.filter((f) => f.text).length)} use="วัตถุดิบหาจุดที่ต้องแก้ UX" />
        </StatGrid>
      </div>

      <Block title="คะแนนเฉลี่ยรายสัปดาห์" use="ดูว่าหลังแก้หน้าจอแล้วผู้ใช้พอใจขึ้นไหม">
        <WeekChart
          label="คะแนนเฉลี่ย"
          format={(n) => fmtNum(n, 1)}
          series={weekly(list, (f) => f.createdAt, avg, weekList(since, list.map((f) => f.createdAt)))}
        />
      </Block>
    </>
  );
}

