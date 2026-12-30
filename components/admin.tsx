/**
 * ชิ้นส่วนหน้าตาของ /admin — ใช้ซ้ำทุกหน้า เพื่อให้คุณครูเรียนรู้ครั้งเดียวแล้วอ่านได้ทุกหน้า
 *
 * กฎที่ยึด:
 *   - ทุกตัวเลขมีคำอธิบาย "ใช้ทำอะไร" หลังไอคอน ⓘ (prop `use` บังคับใส่)
 *   - กราฟวาดด้วย SVG/CSS เอง ไม่เพิ่มไลบรารีกราฟ เพราะต้องการแค่แท่งกับเส้น
 *   - ตัวกรองเป็นลิงก์ธรรมดา กดแล้วเปลี่ยน URL ใช้ได้แม้ JavaScript ยังโหลดไม่เสร็จ
 */

import Link from "next/link";
import clsx from "clsx";
import { Inbox, Info } from "lucide-react";
import { Phrases } from "@/components/layout";
import { RANGES, REGIONS, REGION_LABEL, fmtNum, fmtWeek, type Range } from "@/lib/analytics";
import { glue } from "@/lib/thai";
import type { Region } from "@/lib/types";

export function AdminHeader({
  title,
  sub,
  children,
}: {
  title: string;
  sub: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-6">
      <h1 className="font-serif text-3xl leading-tight text-earth-900 sm:text-4xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-lg leading-relaxed text-earth-700"><Phrases>{sub}</Phrases></p>
      {children && <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">{children}</div>}
    </header>
  );
}

/** ปุ่มกรองช่วงเวลา (+ ภาค ถ้าส่ง region มา) — สร้าง URL ใหม่โดยเก็บพารามิเตอร์อื่นไว้ */
export function Filters({
  path,
  range,
  region,
  params = {},
}: {
  path: string;
  range: Range;
  /** undefined = หน้านี้ไม่มีตัวกรองภาค · null = เลือก "ทุกภาค" อยู่ */
  region?: Region | null;
  params?: Record<string, string | undefined>;
}) {
  const href = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const all = { ...params, range, region: region ?? undefined, ...patch };
    for (const [k, v] of Object.entries(all)) if (v) q.set(k, v);
    return `${path}?${q.toString()}`;
  };
  return (
    <>
      <Pills
        label="ช่วงเวลา"
        items={RANGES.map((r) => ({ label: r.label, href: href({ range: r.id }), on: r.id === range }))}
      />
      {region !== undefined && (
        <Pills
          label="ภาค"
          items={[
            { label: "ทุกภาค", href: href({ region: undefined }), on: region === null },
            ...REGIONS.map((r) => ({ label: REGION_LABEL[r], href: href({ region: r }), on: region === r })),
          ]}
        />
      )}
    </>
  );
}

export function Pills({
  label,
  items,
}: {
  label: string;
  items: { label: string; href: string; on: boolean }[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      <span className="text-sm text-earth-500">{label}</span>
      {items.map((it) => (
        <Link
          key={it.href}
          href={it.href}
          aria-current={it.on ? "true" : undefined}
          className={clsx(
            "inline-flex min-h-11 items-center rounded-full border px-4 transition",
            it.on
              ? "border-ink-800 bg-ink-800 text-paper-50"
              : "border-paper-400 bg-paper-50 text-earth-800 hover:border-gold-400"
          )}
        >
          {it.label}
        </Link>
      ))}
    </div>
  );
}

/**
 * หัวข้อที่กด ⓘ แล้วกางคำอธิบายว่า "ใช้ทำอะไร" — อ่านครั้งเดียวก็พอ จึงไม่ต้องขึ้นเต็มหน้าทุกวัน
 * ใช้ <details> ของเบราว์เซอร์ กดได้ทั้งบรรทัด และใช้คีย์บอร์ดได้เอง
 */
function Why({ use, children }: { use: string; children: React.ReactNode }) {
  return (
    <details>
      <summary className="flex min-h-11 cursor-pointer list-none items-start justify-between gap-2">
        {children}
        <Info size={18} className="mt-1 shrink-0 text-earth-400" aria-label="ใช้ทำอะไร" />
      </summary>
      <p className="mb-2 text-sm leading-snug text-earth-700">ใช้ทำอะไร: {use}</p>
    </details>
  );
}

/** ตัวเลข 1 ตัว + กดดูได้ว่าใช้ทำอะไร */
export function Stat({
  label,
  value,
  use,
  tone = "plain",
}: {
  label: string;
  value: string;
  use: string;
  tone?: "plain" | "warn" | "good";
}) {
  return (
    <div className="app-card flex flex-col justify-between p-4 sm:p-5">
      <Why use={use}>
        <span className="text-earth-700">{glue(label)}</span>
      </Why>
      <p
        className={clsx(
          "mt-1 font-serif text-3xl tabular-nums sm:text-4xl",
          tone === "warn" ? "text-warn-500" : tone === "good" ? "text-verified-600" : "text-earth-900"
        )}
      >
        {value}
      </p>
    </div>
  );
}

export function StatGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{children}</div>;
}

export function Block({
  title,
  use,
  children,
  className,
}: {
  title: string;
  /** ทุกบล็อกที่มีตัวเลขต้องบอกว่าเอาไปใช้ทำอะไร */
  use?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={clsx("app-card mt-6 p-5 sm:p-6", className)}>
      {use ? (
        <Why use={use}>
          <h2 className="font-serif text-2xl text-earth-900">{title}</h2>
        </Why>
      ) : (
        <h2 className="font-serif text-2xl text-earth-900">{title}</h2>
      )}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** แท่งแนวนอน — ใช้เทียบไม่กี่หมวด (ภาค หัวข้อ) อ่านง่ายกว่ากราฟวงกลม */
export function Bars({
  rows,
  format = (n) => fmtNum(n),
}: {
  rows: { label: string; value: number; highlight?: boolean }[];
  format?: (n: number) => string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="grid grid-cols-[minmax(6rem,auto)_1fr_auto] items-center gap-x-3 gap-y-2.5">
      {rows.map((r) => (
        <div key={r.label} className="contents">
          <span className="text-earth-800">{r.label}</span>
          <div className="h-3.5 rounded-full bg-paper-200" aria-hidden>
            <div
              className={clsx("h-full rounded-full", r.highlight ? "bg-warn-500" : "bg-gold-500")}
              style={{ width: `${(r.value / max) * 100}%` }}
            />
          </div>
          <span className="tabular-nums text-earth-900">{format(r.value)}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * กราฟรายสัปดาห์ — แท่งแนวตั้ง 1 แท่งต่อสัปดาห์
 * ทำเป็นรายสัปดาห์เพื่อให้เห็นชัดว่าหลังแก้ prompt หรือแก้หน้าจอ ตัวเลขเปลี่ยนไปทางไหน
 * สัปดาห์ที่ไม่มีข้อมูลวาดเป็นขีดจาง ไม่ใช่ศูนย์ เพราะ "ไม่มีข้อมูล" ไม่เท่ากับ "ได้ 0"
 */
export function WeekChart({
  series,
  format = (n) => fmtNum(n),
  label,
}: {
  series: { week: string; value: number | null }[];
  format?: (n: number) => string;
  label: string;
}) {
  if (series.length === 0) return <Empty>ยังไม่มีข้อมูลในช่วงนี้</Empty>;
  // 1–2 สัปดาห์วาดออกมาเป็นแท่งใหญ่แท่งเดียว ดูเหมือนมีอะไรผิดปกติทั้งที่แค่ข้อมูลยังน้อย
  const filled = series.filter((s) => s.value !== null);
  if (filled.length < 3) {
    const latest = filled[filled.length - 1];
    return (
      <p className="rounded-2xl bg-paper-200/60 px-4 py-3 text-earth-700">
        {latest ? (
          <>
            สัปดาห์ล่าสุด: <strong className="font-medium text-earth-900">{format(latest.value as number)}</strong> ·{" "}
          </>
        ) : null}
        กราฟจะขึ้นเมื่อมีข้อมูลครบ 3 สัปดาห์
      </p>
    );
  }
  const vals = series.map((s) => s.value ?? 0);
  const max = Math.max(...vals) || 1;
  const w = 100 / series.length;
  const last = [...series].reverse().find((s) => s.value !== null);
  return (
    <figure>
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        className="h-36 w-full"
        role="img"
        aria-label={`${label} รายสัปดาห์ ล่าสุด ${last?.value === null || !last ? "ไม่มีข้อมูล" : format(last.value)}`}
      >
        {series.map((s, i) => {
          const h = s.value === null ? 0.6 : Math.max(0.6, (s.value / max) * 38);
          return (
            <rect
              key={s.week}
              x={i * w + w * 0.15}
              y={40 - h}
              width={w * 0.7}
              height={h}
              rx={0.6}
              className={s.value === null ? "fill-paper-300" : "fill-gold-500"}
            >
              <title>{`สัปดาห์ ${fmtWeek(s.week)}: ${s.value === null ? "ไม่มีข้อมูล" : format(s.value)}`}</title>
            </rect>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex justify-between text-sm text-earth-500">
        <span>{fmtWeek(series[0].week)}</span>
        <span>
          สัปดาห์ล่าสุด:{" "}
          <strong className="font-medium text-earth-900">
            {last && last.value !== null ? format(last.value) : "—"}
          </strong>
        </span>
        <span>{fmtWeek(series[series.length - 1].week)}</span>
      </figcaption>
    </figure>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-paper-400 px-5 py-10 text-center text-earth-700">
      <Inbox size={26} className="text-earth-400" aria-hidden />
      <p className="max-w-md leading-relaxed">{children}</p>
    </div>
  );
}

/** ตารางมาตรฐาน — เลื่อนข้างได้บนมือถือ มีเงาที่ขอบบอกว่ายังมีต่อ (.scroll-hint) */
export function Table({ head, children }: { head: React.ReactNode[]; children: React.ReactNode }) {
  return (
    <div className="scroll-hint overflow-x-auto">
      <table className="w-full min-w-[36rem] border-collapse text-left">
        <thead>
          <tr className="border-b border-paper-300 text-sm text-earth-500">
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-3 py-2 font-normal first:pl-0">
                {typeof h === "string" ? glue(h) : h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:border-b [&_td]:border-paper-200 [&_td]:px-3 [&_td]:py-3 [&_td:first-child]:pl-0">
          {children}
        </tbody>
      </table>
    </div>
  );
}

/** ปุ่มดาวน์โหลดไฟล์ส่งออก + บอกชัดว่ามีอะไร และไม่มีอะไรแน่นอน */
export function ExportCard({
  title,
  href,
  rows,
  includes,
  excludes,
  warning,
  note = "เปิดใน Excel ได้",
}: {
  title: string;
  href: string;
  /** เปิดไฟล์ด้วยอะไร — JSONL เปิดใน Excel ไม่ได้ */
  note?: string;
  rows: number;
  includes: string;
  excludes: string;
  warning?: string;
}) {
  return (
    <div className="rounded-2xl border border-paper-300 bg-paper-50 p-5">
      <p className="font-serif text-xl text-earth-900">{title}</p>
      <p className="text-sm text-earth-500">{fmtNum(rows)} แถว · {note}</p>
      <p className="mt-3 text-earth-800">✓ มี: {includes}</p>
      <p className="mt-1 text-earth-700">✕ ไม่มี: {excludes}</p>
      {warning && <p className="mt-2 rounded-xl bg-warn-200/50 px-3 py-2 text-sm text-warn-900">{warning}</p>}
      {rows > 0 ? (
        <a
          href={href}
          className="mt-4 inline-flex min-h-12 items-center rounded-2xl bg-ink-800 px-5 font-medium text-paper-50 transition hover:bg-ink-700"
        >
          ดาวน์โหลด
        </a>
      ) : (
        <p className="mt-4 inline-flex min-h-12 items-center rounded-2xl bg-paper-200 px-5 text-earth-500">ยังไม่มีข้อมูลให้ดาวน์โหลด</p>
      )}
    </div>
  );
}

/** แสดงเมื่อเซิร์ฟเวอร์ยังตั้งค่าไม่ครบ — บอกว่าต้องทำอะไร แทน error ที่อ่านไม่ออก */
export function ConfigProblem({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-warn-500/40 bg-warn-200/40 p-5 text-warn-900" role="alert">
      <p className="font-medium">หน้านี้ยังแสดงข้อมูลไม่ได้</p>
      <p className="mt-1 leading-relaxed">{message}</p>
      <p className="mt-2 text-sm">ส่งข้อความนี้ให้คนดูแลเว็บ (นิค) ได้เลย</p>
    </div>
  );
}
