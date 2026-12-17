import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen, ClipboardCheck, Mic } from "lucide-react";
import { Suspense } from "react";
import clsx from "clsx";
import { Progress } from "@/components/ui";
import { Page } from "@/components/layout";
import FeedbackBox from "@/components/FeedbackBox";
import { HomeBodySkeleton } from "@/components/skeletons";
import { currentUser } from "@/lib/supabase/server";
import {
  countCorrections,
  listChaptersOfUser,
  listClipsOfSessions,
  listSessionsOfUser,
  myProfile,
} from "@/lib/store";
import { topics } from "@/lib/demo";
import { DEMO_BOOK } from "@/lib/chrome";
import type { Session } from "@/lib/types";
import AskNext from "./AskNext";
import RevokeLink from "./RevokeLink";

export const metadata = { title: "หน้าหลัก — เล่าไว้" };

/** หน้าส่วนตัวของแต่ละบ้าน ห้ามถูก cache เป็นหน้าเดียวให้ทุกคน ไม่ว่าตั้งค่า Supabase ไว้ตอน build หรือไม่ */
export const dynamic = "force-dynamic";

/**
 * หน้าหลักหลังเข้าสู่ระบบ
 *
 *   คำทักทายสั้น → งานต่อไป (ทำต่อ / ตรวจบท) → ถามเรื่องไหนต่อ → ผู้เล่า → หนังสือ → สรุปตัวเลข
 *
 * ปรับตามผลทดสอบกับผู้ใช้ (UX/UI that need fixing):
 *   - ปุ่มเริ่มเรื่องใหม่เหลือทางเดียวต่ออุปกรณ์ มือถือ = ปุ่มไมค์ตรงกลางแท็บล่าง · คอม = ปุ่มขวาบน
 *   - การ์ดเล็กลง สูงเท่ากัน ไม่ต้องเลื่อนข้างบนมือถือ
 *   - สถิติย้ายไปล่างสุด เพราะไม่ใช่สิ่งที่ต้องทำ
 *   - หนังสือมีส่วนของตัวเอง ปุ่ม "เปิดหนังสือ" หน้าตาเป็นปุ่มจริง ไม่ใช่ป้ายสถานะสีเขียว
 *
 * ทำไมใช้โครงนี้:
 * หน้าเดิมเปิดมาด้วยสถิติ 4 ใบ ซึ่งตอบคำถามว่า "เก็บไปแล้วเท่าไร"
 * แต่สิ่งที่คนเปิดแอปอยากรู้คือ "ตอนนี้ต้องทำอะไรต่อ"
 * โครงของ Nixtio วางงานที่ทำได้ไว้บนสุด แล้วค่อยแสดงความคืบหน้าทีหลัง ตรงกับที่ต้องการพอดี
 *
 * แถบเริ่มจากหัวข้อแสดง "ตัวอย่างคำถาม" แทนช่องพิมพ์เปล่า
 * เพราะ insight หลักของผลิตภัณฑ์คือ ลูกหลานไม่รู้ว่าจะถามอะไร
 * ช่องพิมพ์เปล่า ๆ จึงเป็นสิ่งที่ผิดที่สุดที่จะยื่นให้เขา
 */
export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/library");

  /*
   * ⚠️ การตรวจสิทธิ์และ redirect ต้องอยู่ตรงนี้ ห้ามย้ายเข้าไปใน Suspense
   * redirect ที่เกิดใน component ที่ถูก suspend จะทำงานไม่ตรงที่คาด
   *
   * ดึงแค่ sessions ตรงนี้เพื่อตัดสินว่าจะแสดงหน้าว่างหรือหน้าเต็ม
   * ส่วนที่เหลือปล่อยให้ stream คำทักทายจึงขึ้นทันทีโดยไม่ต้องรอฐานข้อมูล
   */
  const sessions = await listSessionsOfUser(user.id);

  const firstName = ((await myProfile())?.name ?? "").trim().split(" ")[0];
  // "คุณแม่" ติดกันได้ แต่ชื่ออังกฤษต้องเว้นวรรค ไม่งั้นอ่านเป็นคำเดียว
  const hello = firstName && `คุณ${/^[A-Za-z0-9]/.test(firstName) ? " " : ""}${firstName}`;

  // เซิร์ฟเวอร์ของ Vercel เป็นเวลา UTC ถ้าไม่ระบุโซน คนไทยจะเจอ "สวัสดีตอนเช้า" ตอนเย็น
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", timeZone: "Asia/Bangkok" }).format(new Date()),
  );
  const greet =
    hour < 12 ? "สวัสดีตอนเช้า" : hour < 18 ? "สวัสดีตอนบ่าย" : "สวัสดีตอนค่ำ";

  /* ───────── ยังไม่มีข้อมูล: ปุ่มเริ่มอัดใหญ่ ๆ ปุ่มเดียว ─────────
   * ของเดิมมีการ์ดสอน 3 ขั้น ("บอกเราว่าท่านคือใคร / ขอความยินยอม / ตรวจแล้วได้หนังสือ")
   * แต่คนที่ล็อกอินแล้วอ่านหน้าแรกมาแล้ว รู้แล้วว่าแอปทำอะไร การ์ดสอนจึงแค่ขวางทาง
   */
  if (sessions.length === 0) {
    return (
      <Page width="app">
        <Greeting
          muted={`${greet} ${hello}`}
          strong="เริ่มเก็บเรื่องแรกของท่าน"
        />
        <StartCard />
        <p className="mt-6 text-center">
          <Link
            href={DEMO_BOOK}
            className="inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-earth-700 underline-offset-4 transition hover:text-earth-900 hover:underline"
          >
            <BookOpen size={18} /> ดูตัวอย่างหนังสือ
          </Link>
        </p>
      </Page>
    );
  }

  /* ───────── มีข้อมูลแล้ว ───────── */
  return (
    <Page width="app">
      <Greeting
        muted={`${greet} ${hello}`}
        strong="วันนี้อยากฟังเรื่องอะไรของท่าน?"
      />

      <Suspense fallback={<HomeBodySkeleton />}>
        <LibraryBody userId={user.id} sessions={sessions} />
      </Suspense>

      {/* เฉพาะคนที่ใช้ไปแล้วอย่างน้อยหนึ่งเรื่อง คนที่ยังไม่เคยใช้ไม่มีอะไรให้ติ */}
      <div className="mt-10">
        <FeedbackBox page="library" folded />
      </div>
    </Page>
  );
}

/* ═══════════════════════ ชิ้นส่วนของหน้า ═══════════════════════ */

/**
 * คำทักทาย — สั้นและเล็กกว่าเดิม (ของเดิมเป็น hero ใหญ่ + ฟองคำพูด + โลโก้ ซึ่งผู้ทดสอบบอกว่าไม่เห็นความสำคัญ)
 * ปุ่ม "เล่าเรื่องใหม่" อยู่ในแถบบน (จอคอม) และปุ่มไมค์กลางแท็บล่าง (มือถือ) จึงไม่ต้องมีซ้ำตรงนี้
 */
function Greeting({
  muted,
  strong,
  sub,
}: {
  muted: string;
  strong: string;
  sub?: string;
}) {
  return (
    <header className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-earth-500">{muted}</p>
        <h1 className="mt-1 font-serif text-3xl leading-tight text-earth-900 sm:text-4xl">
          {strong}
        </h1>
        {sub && (
          <p className="mt-3 max-w-xl text-lg leading-relaxed text-earth-700">
            {sub}
          </p>
        )}
      </div>
    </header>
  );
}

/** แถวการ์ด — มือถือเรียงลงเป็นแถว (ไม่เลื่อนข้างแล้ว เห็นครบในจอเดียว) · จอกว้างเรียงคอลัมน์สูงเท่ากัน */
function CardRow({
  children,
  cols = 3,
}: {
  children: React.ReactNode;
  cols?: 2 | 3;
}) {
  return (
    <div
      className={clsx(
        "mt-6 grid gap-3 md:items-stretch md:gap-4",
        cols === 3 ? "md:grid-cols-3" : "md:grid-cols-2",
      )}
    >
      {children}
    </div>
  );
}

/**
 * การ์ดเริ่มอัด — ปุ่มไมค์ใหญ่ทางซ้าย หัวข้อชีวิตทางขวา อยู่ในการ์ดเดียว
 * กดไมค์ = เริ่มเลยโดยไม่ต้องเลือก · กดหัวข้อ = เริ่มโดยเปิดคำถามหัวข้อนั้นไว้ให้
 */
function StartCard() {
  return (
    <section className="app-card mt-6 grid gap-6 p-5 sm:p-7 md:grid-cols-[auto_1fr] md:items-center md:gap-10">
      <Link
        href="/interview/new"
        className="group flex items-center gap-4 md:flex-col md:gap-3 md:text-center"
      >
        <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full btn-warm ring-8 ring-gold-200/60 transition group-hover:scale-105 md:h-28 md:w-28">
          <Mic size={36} />
        </span>
        <span>
          <span className="block text-xl font-semibold text-earth-900">
            เริ่มอัดเสียงเลย
          </span>
          <span className="block text-earth-500">ใช้เวลาไม่ถึงนาทีก็เริ่มได้</span>
        </span>
      </Link>

      <div className="md:border-l md:border-paper-300 md:pl-10">
        <p className="font-medium text-earth-900">หรือเลือกหัวข้อที่อยากฟัง</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {topics.map((t) => (
            <Link
              key={t.id}
              href={`/interview/new?topic=${t.id}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-paper-300 bg-paper-100 px-4 text-earth-800 transition hover:border-gold-400 hover:bg-gold-200/60"
            >
              <span aria-hidden>{t.icon}</span> {t.title}
            </Link>
          ))}
        </div>
        <p className="mt-3 text-sm text-earth-500">ทุกหัวข้อมีคำถามเตรียมไว้ให้แล้ว</p>
      </div>
    </section>
  );
}

/* ═══════════════════════ ส่วนที่ต้องรอฐานข้อมูล ═══════════════════════ */

/**
 * แยกออกมาเพื่อให้ Suspense สตรีมได้
 * ดึงคลิปของทุก session ด้วยคำสั่งเดียว ไม่ใช่ยิงทีละ session แบบ N+1
 */
async function LibraryBody({
  userId,
  sessions,
}: {
  userId: string;
  sessions: Session[];
}) {
  const [chapters, pairs, allClips] = await Promise.all([
    listChaptersOfUser(userId),
    countCorrections(),
    listClipsOfSessions(sessions.map((s) => s.id)),
  ]);

  const totalMinutes = Math.round(
    allClips.reduce((sum, c) => sum + (c.durationMs ?? 0), 0) / 60000,
  );
  const verifiedClaims = allClips.flatMap((c) => c.claims).length;
  const pending = chapters.filter((c) => !c.approved);
  // sessions เรียงใหม่สุดก่อน — "ทำต่อ" พาไปหาผู้เล่าที่คุยล่าสุด
  const latest = sessions[0];
  const latestStarted = allClips.some((c) => c.sessionId === latest.id);

  return (
    <>
      {/* ── งานต่อไป: ทำต่อจากที่ค้าง + บทที่รอตรวจ ── */}
      <CardRow cols={pending.length ? 2 : 3}>
        <ActionCard
          href={`/interview/${latest.id}`}
          icon={<Mic size={20} />}
          iconClass=""
          title={
            latestStarted
              ? `ทำต่อ: คำถามถัดไปของ${latest.elderName}`
              : `เริ่มถาม${latest.elderName}ข้อแรก`
          }
          body={
            latestStarted
              ? "เปิดคำถามข้อถัดไปที่ยังไม่ได้ถาม แล้วอ่านให้ท่านฟัง"
              : "เปิดคำถามข้อแรกของหัวข้อที่เลือกไว้ แล้วอ่านให้ท่านฟัง"
          }
          primary
        />
        {pending.length > 0 && (
          <ActionCard
            href={`/review/${pending[0].id}`}
            icon={<ClipboardCheck size={20} />}
            iconClass="bg-gold-400 text-earth-900"
            title={
              pending.length > 1
                ? `ตรวจบทที่รอ ${pending.length} บท`
                : `ตรวจบท "${pending[0].title}"`
            }
            body="ยืนยันแล้วได้หนังสือพร้อม QR"
            highlight
          />
        )}
      </CardRow>

      <AskNext
        elders={sessions.map((s) => ({ id: s.id, name: s.elderName }))}
        topics={topics.map((t) => ({ id: t.id, title: t.title, icon: t.icon }))}
      />

      {/* ── ผู้เล่าแต่ละคน ── */}
      <section id="elders" className="mt-10 scroll-mt-24">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-serif text-2xl text-earth-900 sm:text-3xl">
            ผู้เล่าในคลัง
          </h2>
          <span className="pill-badge">{sessions.length} ท่าน</span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sessions.map((s) => {
            const mine = chapters.filter((c) => c.sessionId === s.id);
            const done = new Set(mine.map((c) => c.title));
            const clips = allClips.filter((c) => c.sessionId === s.id);
            const mins = Math.round(
              clips.reduce((n, c) => n + (c.durationMs ?? 0), 0) / 60000,
            );
            const fresh = clips.length === 0;

            return (
              <article key={s.id} className="app-card flex flex-col p-5">
                <div className="flex items-center gap-4">
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold-200 to-gold-400 font-serif text-2xl text-earth-900">
                    {s.elderName.slice(0, 1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-serif text-2xl text-earth-900">
                      {s.elderName}
                    </h3>
                    <p className="text-earth-700">
                      {s.relation || "ผู้เล่า"} ·{" "}
                      {fresh
                        ? "ยังไม่ได้เล่า"
                        : `${clips.length} คลิป · ${mins} นาที`}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-baseline justify-between text-sm text-earth-700">
                    <span>หัวข้อชีวิตที่เล่าแล้ว</span>
                    <span className="tabular-nums">
                      {done.size}/{topics.length}
                    </span>
                  </div>
                  <Progress value={done.size} max={topics.length} />
                  {done.size > 0 && (
                    <p className="mt-2 text-sm text-earth-700">
                      {topics
                        .filter((t) => done.has(t.title))
                        .map((t) => `${t.icon} ${t.title}`)
                        .join(" · ")}
                    </p>
                  )}
                </div>

                {/* มีผู้เล่าคนเดียว การ์ด "ทำต่อ" บนสุดพาไปที่เดียวกันแล้ว */}
                {sessions.length > 1 && (
                  <Link
                    href={`/interview/${s.id}`}
                    className="btn-warm mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 font-medium transition"
                  >
                    <Mic size={17} /> {fresh ? "เริ่มเล่าเรื่องแรก" : "เล่าเรื่องต่อ"}
                  </Link>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* ── หนังสือ: ปลายทางของทั้งหมด มีที่ของตัวเอง ── */}
      <section id="books" className="mt-10 scroll-mt-24">
        <h2 className="mb-4 font-serif text-2xl text-earth-900 sm:text-3xl">
          หนังสือของครอบครัว
        </h2>
        {chapters.length === 0 ? (
          <div className="app-card flex flex-wrap items-center justify-between gap-4 p-5">
            <p className="text-earth-700">
              ยังไม่มีบท เล่าให้ครบหนึ่งหัวข้อ แล้วกด &quot;เรียบเรียงเป็นบท&quot;
              ในหน้าสัมภาษณ์
            </p>
            <Link
              href={DEMO_BOOK}
              className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-paper-400 px-5 text-earth-800 transition hover:border-gold-400"
            >
              <BookOpen size={17} /> ดูตัวอย่างหนังสือ
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {chapters.map((c) => {
              const elder = sessions.find((s) => s.id === c.sessionId);
              return (
                <article key={c.id} className="app-card flex flex-col p-5">
                  <p className="text-sm text-earth-500">{elder?.elderName}</p>
                  <h3 className="mt-1 font-serif text-xl leading-snug text-earth-900">
                    {c.title}
                  </h3>
                  <p
                    className={clsx(
                      "mt-1 text-sm",
                      c.approved ? "text-verified-600" : "text-earth-700",
                    )}
                  >
                    {c.approved ? "✓ ยืนยันแล้ว แชร์ได้" : "รอคุณตรวจก่อนแชร์"}
                  </p>
                  <Link
                    href={
                      c.approved ? `/book/${c.shareToken}` : `/review/${c.id}`
                    }
                    className={clsx(
                      "mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 px-5 font-medium transition",
                      c.approved
                        ? "border-gold-400 text-earth-900 hover:bg-gold-200"
                        : "border-gold-400 bg-gold-200 text-earth-900 hover:bg-gold-300",
                    )}
                  >
                    {c.approved ? (
                      <BookOpen size={18} />
                    ) : (
                      <ClipboardCheck size={18} />
                    )}
                    {c.approved ? "เปิดหนังสือ" : "ตรวจบทนี้"}
                  </Link>
                  {c.approved && <RevokeLink chapterId={c.id} title={c.title} />}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ── สรุปตัวเลข: ไว้ล่างสุด เพราะเป็นความภูมิใจ ไม่ใช่งานที่ต้องทำ ── */}
      <section className="app-card mt-10 p-5" aria-label="สรุปคลังของคุณ">
        <p className="mb-3 text-sm text-earth-500">ที่เก็บไว้แล้วทั้งหมด</p>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {[
            [totalMinutes, "นาที", "เสียงของท่าน"],
            [chapters.length, "บท", "เรียบเรียงแล้ว"],
            [verifiedClaims, "เรื่อง", "ตรวจกับเสียงจริงแล้ว"],
            // 0 คู่ไม่ได้บอกอะไรกับครอบครัว ขึ้นเมื่อเคยแก้คำแล้วเท่านั้น
            ...(pairs > 0 ? [[pairs, "คู่", "คำถิ่นที่คุณช่วยแก้"]] : []),
          ].map(([v, unit, label]) => (
            <div key={label as string}>
              <dt className="sr-only">{label}</dt>
              <dd className="font-serif text-3xl leading-none text-earth-900">
                {(v as number).toLocaleString("th-TH")}
                <span className="ml-1 text-base text-earth-700">{unit}</span>
              </dd>
              <dd className="mt-1 text-sm text-earth-700">{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="mt-8 text-sm leading-relaxed text-earth-500">
        คุณเห็นเฉพาะเรื่องที่ผูกกับบัญชีนี้ · ลิงก์หนังสือที่แชร์ออกไปใช้รหัสที่เดาไม่ได้
        ยกเลิกได้ที่การ์ดของหนังสือแต่ละเล่ม
      </p>
    </>
  );
}

function ActionCard({
  href,
  icon,
  iconClass,
  title,
  body,
  primary,
  highlight,
}: {
  href: string;
  icon: React.ReactNode;
  iconClass: string;
  title: string;
  body: string;
  /** งานหลักของหน้า — พื้นเข้ม */
  primary?: boolean;
  /** มีงานค้าง — ขอบทองให้ตาหยุดที่ใบนี้ */
  highlight?: boolean;
}) {
  return (
    <Link
      href={href}
      className={clsx(
        "group flex items-center gap-4 rounded-[1.5rem] border p-4 transition sm:p-5",
        primary ? "btn-warm border-gold-400" : "app-card",
        highlight && "border-gold-400/70 ring-4 ring-gold-200/60",
      )}
    >
      <span
        className={clsx(
          "grid h-11 w-11 shrink-0 place-items-center rounded-2xl",
          primary ? "bg-paper-50/60 text-earth-900" : iconClass,
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={clsx(
            "block text-lg leading-snug font-medium",
            "text-earth-900",
          )}
        >
          {title}
        </span>
        <span
          className={clsx(
            "mt-0.5 block text-sm leading-relaxed",
            primary ? "text-earth-800" : "text-earth-700",
          )}
        >
          {body}
        </span>
      </span>
      <ArrowRight
        size={18}
        className="shrink-0 transition group-hover:translate-x-1"
      />
    </Link>
  );
}
