import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen, ClipboardCheck, Mic, UserPlus } from "lucide-react";
import { Suspense } from "react";
import clsx from "clsx";
import { Progress } from "@/components/ui";
import { Page, PageHeader, Phrases } from "@/components/layout";
import FeedbackBox from "@/components/FeedbackBox";
import { HomeBodySkeleton } from "@/components/skeletons";
import { currentUser } from "@/lib/supabase/server";
import {
  countCorrections,
  listChaptersOfUser,
  listClipsOfSessions,
  listSessionsOfUser,
  listTopics,
  myProfile,
} from "@/lib/store";
import { DEMO_BOOK } from "@/lib/chrome";
import type { Chapter, Clip, Session, Topic } from "@/lib/types";
import { nextStep } from "@/lib/journey";
import JourneySteps from "@/components/JourneySteps";
import AskNext from "./AskNext";
import RevokeLink from "./RevokeLink";
import TopicIcon from "@/components/TopicIcon";
import TopicTile from "@/components/TopicTile";

export const metadata = { title: "หน้าหลัก — เล่าไว้" };

/** หน้าส่วนตัวของแต่ละบ้าน ห้ามถูก cache เป็นหน้าเดียวให้ทุกคน ไม่ว่าตั้งค่า Supabase ไว้ตอน build หรือไม่ */
export const dynamic = "force-dynamic";

/**
 * หน้าหลักหลังเข้าสู่ระบบ
 *
 *   คำทักทาย → งานถัดไปหนึ่งอย่าง + แถบ 4 ขั้น → เปลี่ยนเรื่อง → ผู้เล่า → หนังสือ → สรุปตัวเลข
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

  const topics = await listTopics();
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
        <PageHeader eyebrow={`${greet} ${hello}`} title="เริ่มเก็บเรื่องแรกของท่าน" />
        <StartCard topics={topics} />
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
      <PageHeader eyebrow={`${greet} ${hello}`} title="มาทำต่อกันค่ะ" />

      <Suspense fallback={<HomeBodySkeleton />}>
        <LibraryBody userId={user.id} sessions={sessions} topics={topics} />
      </Suspense>

      {/* เฉพาะคนที่ใช้ไปแล้วอย่างน้อยหนึ่งเรื่อง คนที่ยังไม่เคยใช้ไม่มีอะไรให้ติ */}
      <div className="mt-10">
        <FeedbackBox page="library" folded />
      </div>
    </Page>
  );
}

/* ═══════════════════════ ชิ้นส่วนของหน้า ═══════════════════════ */

/** ภาพข้างการ์ดใหญ่ — บนมือถืออยู่เหนือข้อความ บนคอมอยู่ขวา ไม่มีตัวหนังสือทับบนรูป */
function SidePhoto({ src, alt, at = "50% 30%" }: { src: string; alt: string; at?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/img/${src}.webp`}
      alt={alt}
      width={900}
      height={600}
      className="h-44 w-full object-cover sm:h-56 md:order-last md:h-full md:min-h-72"
      style={{ objectPosition: at }}
    />
  );
}

/**
 * เริ่มอัด — ปุ่มไมค์ใหญ่ปุ่มเดียวข้างภาพถ่าย แล้วตามด้วยหัวข้อเป็นการ์ดภาพ
 * กดไมค์ = เริ่มเลยโดยไม่ต้องเลือก · กดหัวข้อ = เริ่มโดยเปิดคำถามหัวข้อนั้นไว้ให้
 */
function StartCard({ topics }: { topics: Topic[] }) {
  return (
    <>
      <section className="app-card mt-6 grid overflow-hidden md:grid-cols-[1.15fr_1fr]">
        <SidePhoto src="granddaughter" alt="หลานสาวนั่งซบไหล่คุณยาย" />
        <div className="p-6 sm:p-9">
          <Link href="/interview/new" className="group flex flex-col items-center gap-4 text-center">
            <span className="grid h-28 w-28 place-items-center rounded-full btn-warm ring-8 ring-gold-200/60 transition group-hover:scale-105">
              <Mic size={42} />
            </span>
            <span>
              <span className="block text-2xl font-bold text-earth-900">เริ่มอัดเสียงเลย</span>
              <span className="mt-1 block text-lg text-earth-700">ใช้เวลาไม่ถึงนาทีก็เริ่มได้</span>
            </span>
          </Link>
          <JourneySteps at={0} className="mt-7 border-t border-paper-300 pt-6" />
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-[1.7rem] text-earth-900">หรือเลือกเรื่องที่อยากฟัง</h2>
        <p className="mt-1 text-lg text-earth-700">ทุกเรื่องมีคำถามเตรียมไว้ให้แล้ว</p>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
          {topics.map((t) => (
            <TopicTile key={t.id} id={t.id} title={t.title} href={`/interview/new?topic=${t.id}`} />
          ))}
        </div>
      </section>
    </>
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
  topics,
}: {
  userId: string;
  sessions: Session[];
  topics: Topic[];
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
  // คนที่คุยด้วยล่าสุดขึ้นก่อน — งานถัดไปบนสุดเป็นของท่านนั้น
  const lastTalk = (s: Session) => allClips.findLast((c) => c.sessionId === s.id)?.createdAt ?? s.createdAt;
  const elders = [...sessions].sort((a, b) => lastTalk(b).localeCompare(lastTalk(a)));
  const current = elders[0];

  return (
    <>
      <NextCard elder={current} clips={allClips} chapters={chapters} topics={topics} />

      <AskNext
        elders={elders.map((s) => ({ id: s.id, name: s.elderName }))}
        topics={topics.map((t) => ({ id: t.id, title: t.title }))}
      />

      {/* ── ผู้เล่าแต่ละคน ── */}
      <section id="elders" className="mt-12 scroll-mt-24">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-serif text-[1.7rem] text-earth-900">
            ผู้เล่าของบ้านนี้
          </h2>
          <span className="pill-badge">{sessions.length} ท่าน</span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {elders.map((s) => {
            const next = nextStep(s, allClips, chapters, topics);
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
                        : `${clips.length} เรื่อง · ${mins} นาที`}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-baseline justify-between text-earth-700">
                    <span>หัวข้อที่เล่าแล้ว</span>
                    <span className="tabular-nums">
                      {done.size}/{topics.length}
                    </span>
                  </div>
                  <Progress value={done.size} max={topics.length} />
                  {done.size > 0 && (
                    <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-earth-800">
                      {topics
                        .filter((t) => done.has(t.title))
                        .map((t) => (
                          <span key={t.id} className="inline-flex items-center gap-1.5">
                            <TopicIcon id={t.id} size={20} /> {t.title}
                          </span>
                        ))}
                    </p>
                  )}
                </div>

                {/* คนแรกมีการ์ดใหญ่บนสุดแล้ว ไม่ต้องมีปุ่มซ้ำ */}
                {s.id !== current.id && (
                  <Link
                    href={next.href}
                    className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-gold-400 px-5 font-medium text-earth-900 transition hover:bg-gold-200"
                  >
                    {next.cta} <ArrowRight size={17} />
                  </Link>
                )}
              </article>
            );
          })}
          <Link
            href="/interview/new?new=1"
            className="flex min-h-24 items-center justify-center gap-3 rounded-[1.75rem] border-2 border-dashed border-paper-400 p-5 text-lg text-earth-800 transition hover:border-gold-400 hover:bg-gold-200/40"
          >
            <UserPlus size={20} /> เพิ่มท่านอื่น
          </Link>
        </div>
      </section>

      {/* ── หนังสือ: ปลายทางของทั้งหมด มีที่ของตัวเอง ── */}
      <section id="books" className="mt-12 scroll-mt-24">
        <h2 className="mb-4 font-serif text-[1.7rem] text-earth-900">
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
                  <div className="flex gap-5">
                    <BookCover elder={elder?.elderName ?? ""} title={c.title} topicId={topics.find((t) => t.title === c.title)?.id} />
                    <div className="min-w-0 flex-1 self-center">
                      <h3 className="font-serif text-2xl leading-snug text-earth-900">{c.title}</h3>
                      <p className="mt-0.5 text-lg text-earth-700">{elder?.elderName}</p>
                      <p className={clsx("mt-2 font-medium", c.approved ? "text-verified-600" : "text-gold-600")}>
                        {c.approved ? "✓ พร้อมแชร์แล้ว" : "รอคุณตรวจ"}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={
                      c.approved ? `/book/${c.shareToken}` : `/review/${c.id}`
                    }
                    className={clsx(
                      "mt-5 inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl border-2 px-5 text-lg font-medium transition",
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
      <section className="mt-12">
        <h2 className="mb-4 font-serif text-[1.7rem] text-earth-900">ที่เก็บไว้แล้วทั้งหมด</h2>
        <dl className="app-card grid grid-cols-2 gap-x-4 gap-y-5 p-5 sm:grid-cols-4 sm:p-7">
          {[
            [totalMinutes, "นาที", "เสียงของท่าน"],
            [chapters.length, "บท", "เรียบเรียงแล้ว"],
            [verifiedClaims, "เรื่อง", "ตรวจกับเสียงจริงแล้ว"],
            // 0 คู่ไม่ได้บอกอะไรกับครอบครัว ขึ้นเมื่อเคยแก้คำแล้วเท่านั้น
            ...(pairs > 0 ? [[pairs, "คู่", "คำถิ่นที่คุณช่วยแก้"]] : []),
          ].map(([v, unit, label]) => (
            <div key={label as string}>
              <dt className="sr-only">{label}</dt>
              <dd className="font-serif text-4xl leading-none text-earth-900">
                {(v as number).toLocaleString("th-TH")}
                <span className="ml-1.5 text-lg text-earth-700">{unit}</span>
              </dd>
              <dd className="mt-2 text-earth-700">{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="mt-6 leading-relaxed text-earth-700">
        เฉพาะบัญชีนี้ที่เห็นเรื่องของบ้านคุณ คนอื่นเห็นได้เฉพาะหนังสือที่คุณส่งลิงก์ให้
        และยกเลิกลิงก์ได้ทุกเมื่อ
      </p>
    </>
  );
}

/** ปกหนังสือย่อ — ของที่ได้จริงควรหน้าตาเหมือนหนังสือ ไม่ใช่แค่แถวข้อความ */
function BookCover({ elder, title, topicId }: { elder: string; title: string; topicId?: string }) {
  return (
    <span
      aria-hidden
      className="flex aspect-[3/4] w-28 shrink-0 flex-col items-center justify-center gap-1.5 rounded-r-lg rounded-l-sm border-l-[7px] border-gold-500 bg-gradient-to-br from-[#fbedc6] to-gold-300 px-1.5 text-center shadow-[0_14px_24px_-14px_rgba(87,70,52,0.7)]"
    >
      <TopicIcon id={topicId} size={34} className="text-earth-800" />
      <span className="font-book text-[0.95rem] leading-snug font-medium text-earth-900">{title}</span>
      <span className="text-[0.8rem] leading-tight text-earth-800">{elder}</span>
    </span>
  );
}

/** ภาพของแต่ละขั้น — เห็นแล้วรู้ว่ากำลังจะทำอะไร */
const STEP_PHOTO: Record<number, [src: string, alt: string]> = {
  2: ["photo-album", "มือของผู้สูงอายุถืออัลบั้มภาพเก่า"],
  4: ["grandpa-baby", "คุณปู่อุ้มหลานหัวเราะอยู่ในสวน"],
};

/** งานถัดไป — ปุ่มทองปุ่มเดียวของหน้า กับแถบบอกว่าเหลืออีกกี่ขั้นถึงได้หนังสือ */
function NextCard({
  elder,
  clips,
  chapters,
  topics,
}: {
  elder: Session;
  clips: Clip[];
  chapters: Chapter[];
  topics: Topic[];
}) {
  const n = nextStep(elder, clips, chapters, topics);
  const [photo, alt] = STEP_PHOTO[n.at] ?? ["granddaughter", "หลานสาวนั่งซบไหล่คุณยาย"];
  return (
    <section className="app-card mt-6 grid overflow-hidden md:grid-cols-[1.35fr_1fr]" aria-labelledby="next-step">
      <SidePhoto src={photo} alt={alt} />
      <div className="p-5 sm:p-8">
        <JourneySteps at={n.at} />
        <h2 id="next-step" className="mt-7 font-serif text-[1.7rem] leading-snug text-earth-900 sm:text-3xl">
          {n.title}
        </h2>
        <p className="mt-2 text-lg text-earth-700">
          <Phrases>{n.body}</Phrases>
        </p>
        <div className="mt-6 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
          <Link
            href={n.href}
            className="btn-warm inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-7 text-lg font-medium transition"
          >
            {n.cta} <ArrowRight size={19} />
          </Link>
          {n.alt && (
            <Link
              href={n.alt.href}
              className="inline-flex min-h-11 items-center justify-center px-3 text-earth-700 underline-offset-4 hover:underline"
            >
              {n.alt.label}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
