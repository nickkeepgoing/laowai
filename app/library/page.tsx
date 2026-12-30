import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen, Check, ChevronRight, ClipboardCheck, FileSignature, ImagePlus, Mic, Plus, UserPlus } from "lucide-react";
import { Suspense } from "react";
import clsx from "clsx";
import { HOME_GRID, Page, Panel, Phrases } from "@/components/layout";
import FeedbackBox from "@/components/FeedbackBox";
import { HomeBodySkeleton } from "@/components/skeletons";
import { currentUser } from "@/lib/supabase/server";
import { listChaptersOfUser, listClipsOfSessions, listCovers, listSessionsOfUser, listTopics, myProfile } from "@/lib/store";
import { DEMO_BOOK } from "@/lib/chrome";
import type { Chapter, Clip, Session, Topic } from "@/lib/types";
import { nextStep, type NextStep } from "@/lib/journey";
import BookCover from "@/components/BookCover";
import TopicIcon from "@/components/TopicIcon";
import { inputClass } from "@/components/ui";

export const metadata = { title: "หน้าหลัก — เล่าไว้" };

/** หน้าส่วนตัวของแต่ละบ้าน ห้ามถูก cache เป็นหน้าเดียวให้ทุกคน ไม่ว่าตั้งค่า Supabase ไว้ตอน build หรือไม่ */
export const dynamic = "force-dynamic";

/**
 * หน้าหลักหลังเข้าสู่ระบบ — สี่กรอบ กรอบละหนึ่งคำถาม
 *
 *   ผู้เล่า (คุยกับใคร) → ทำต่อตอนนี้ (ต้องกดอะไร) → เลือกเรื่องที่จะถาม | หนังสือ (ได้อะไรแล้ว)
 *
 * ของเดิมมีเจ็ดส่วนเรียงกันไม่มีกรอบแบ่ง แต่ละแถวกว้างไม่เท่ากัน และงานเดียวกันโผล่ซ้ำสองสามที่
 * เจ้าของโปรเจกต์บอกว่า "ไม่รู้ว่าอะไรเป็นอะไร" ตอนนี้:
 *   - เลือกท่านครั้งเดียวข้างบน (?who=) สองกรอบถัดมาเป็นของท่านนั้นทั้งหมด
 *   - ปุ่มทองมีปุ่มเดียวทั้งหน้า
 *   - หัวข้อใช้ไอคอนที่ตรงเรื่อง ไม่ใช้ภาพถ่าย เพราะภาพที่มีไม่ตรงกับหลายหัวข้อ
 *   - คนที่ยังไม่มีเรื่องเห็นโครงเดียวกัน พอเริ่มใช้แล้วหน้าไม่เปลี่ยนไปเป็นอีกแบบ
 */
export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ who?: string | string[] }> }) {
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

  return (
    <Page width="app">
      {/* หัวเล็กกว่าหน้าอื่น ให้ปุ่มทองอยู่ในจอแรกของมือถือเสมอ */}
      <h1 className="font-serif text-[1.65rem] leading-snug text-earth-900 sm:text-[2.2rem]">
        <Phrases>{`${greet} ${hello}`.trim()}</Phrases>
      </h1>

      {sessions.length === 0 ? (
        <div className={HOME_GRID}>
          <div className="grid gap-5 lg:gap-6">
            <NextPanel
              step={{
                at: 0,
                title: "เริ่มเก็บเรื่องแรกของท่าน",
                body: "",
                cta: "เริ่มอัดเสียง",
                href: "/interview/new",
              }}
            />
            <TopicsPanel title="เลือกเรื่องที่อยากฟัง" topics={topics} base="/interview/new" />
          </div>
          <BooksPanel chapters={[]} sessions={[]} covers={{}} />
        </div>
      ) : (
        <Suspense fallback={<HomeBodySkeleton />}>
          <LibraryBody userId={user.id} sessions={sessions} topics={topics} who={(await searchParams).who} />
        </Suspense>
      )}
    </Page>
  );
}

/**
 * ส่วนที่ต้องรอฐานข้อมูล — แยกออกมาเพื่อให้ Suspense สตรีมได้
 * ดึงคลิปของทุก session ด้วยคำสั่งเดียว ไม่ใช่ยิงทีละ session แบบ N+1
 */
async function LibraryBody({
  userId,
  sessions,
  topics,
  who,
}: {
  userId: string;
  sessions: Session[];
  topics: Topic[];
  who?: string | string[];
}) {
  const ids = sessions.map((s) => s.id);
  const [chapters, allClips, covers] = await Promise.all([
    listChaptersOfUser(userId),
    listClipsOfSessions(ids),
    listCovers(ids),
  ]);

  // คนที่คุยด้วยล่าสุดขึ้นก่อน — เปิดหน้ามาเจองานของท่านนั้นเลย
  const lastTalk = (s: Session) => allClips.findLast((c) => c.sessionId === s.id)?.createdAt ?? s.createdAt;
  const elders = [...sessions].sort((a, b) => lastTalk(b).localeCompare(lastTalk(a)));
  // who มาจาก URL จึงหาเฉพาะในรายชื่อของบัญชีนี้ ไม่เจอก็ใช้คนล่าสุด
  const elder = elders.find((s) => s.id === who) ?? elders[0];

  return (
    <>
      <Panel title="ผู้เล่า" className="mt-4 sm:mt-6">
        {/* มือถือ: รูปกลมเรียงแถวเดียวเลื่อนข้างได้ แบบที่คุ้นจาก Facebook · จอกว้าง: เป็นช่องเท่ากัน */}
        <ul className="max-sm:snap-row max-sm:-mx-5 max-sm:-my-2 max-sm:flex max-sm:gap-1 max-sm:overflow-x-auto max-sm:px-3 sm:grid sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
          {elders.map((s) => {
            const on = s.id === elder.id;
            const told = allClips.filter((c) => c.sessionId === s.id).length;
            return (
              <li key={s.id} className="max-sm:w-24 max-sm:shrink-0">
                <Link
                  href={`/library?who=${s.id}`}
                  scroll={false}
                  aria-current={on ? "true" : undefined}
                  className={clsx(
                    "flex h-full items-center rounded-2xl transition max-sm:flex-col max-sm:gap-1 max-sm:py-1.5 max-sm:text-center sm:min-h-20 sm:gap-3.5 sm:border-2 sm:px-4",
                    on ? "border-gold-500 sm:bg-gold-200/50" : "border-paper-300 hover:border-gold-400",
                  )}
                >
                  <span
                    className={clsx(
                      "grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold-200 to-gold-400 font-serif text-xl text-earth-900",
                      on && "max-sm:ring-[3px] max-sm:ring-gold-500 max-sm:ring-offset-2",
                    )}
                  >
                    {s.elderName.slice(0, 1)}
                  </span>
                  <span className="min-w-0 max-sm:mt-1 max-sm:w-full sm:flex-1">
                    <span className={clsx("block truncate text-earth-900 sm:text-lg sm:font-semibold", on && "max-sm:font-semibold")}>{s.elderName}</span>
                    <span className="block text-earth-700 max-sm:hidden">{told ? `เล่าแล้ว ${told} เรื่อง` : "ยังไม่ได้เล่า"}</span>
                  </span>
                  {on && <Check size={22} className="shrink-0 text-gold-600 max-sm:hidden" aria-hidden />}
                </Link>
              </li>
            );
          })}
          <li className="max-sm:w-24 max-sm:shrink-0">
            <Link
              href="/interview/new?new=1"
              className="flex h-full items-center justify-center rounded-2xl text-earth-800 transition max-sm:flex-col max-sm:gap-2 max-sm:py-1.5 sm:min-h-20 sm:gap-2.5 sm:border-2 sm:border-dashed sm:border-paper-400 sm:text-lg sm:hover:border-gold-400"
            >
              <span className="grid place-items-center max-sm:h-12 max-sm:w-12 max-sm:rounded-full max-sm:border-2 max-sm:border-dashed max-sm:border-paper-400">
                <UserPlus size={20} />
              </span>
              เพิ่มท่านอื่น
            </Link>
          </li>
        </ul>
        <Link
          href={`/consent/${elder.id}`}
          className="mt-4 -mb-2 inline-flex min-h-11 items-center gap-2 text-earth-700 underline-offset-4 hover:text-earth-900 hover:underline"
        >
          <FileSignature size={18} className="text-gold-600" /> เอกสารยินยอมของ{elder.elderName}
        </Link>
      </Panel>

      <div className={HOME_GRID}>
        <div className="grid gap-5 lg:gap-6">
          <NextPanel step={nextStep(elder, allClips, chapters, topics)} elder={elder} />
          <TopicsPanel
            title={`เลือกเรื่องที่จะถาม${elder.elderName}`}
            topics={topics}
            base={`/interview/${elder.id}`}
            clips={allClips.filter((c) => c.sessionId === elder.id)}
            chapters={chapters.filter((c) => c.sessionId === elder.id)}
          />
        </div>
        <div className="flex flex-col gap-5 lg:gap-6">
          <BooksPanel chapters={chapters} sessions={elders} covers={covers} />
          {/* เฉพาะคนที่ใช้ไปแล้วอย่างน้อยหนึ่งเรื่อง คนที่ยังไม่เคยใช้ไม่มีอะไรให้ติ */}
          <FeedbackBox page="library" folded />
        </div>
      </div>
    </>
  );
}

/* ═══════════════════════ กรอบแต่ละกรอบ ═══════════════════════ */

/** ภาพให้ตรงกับท่าน — ตาต้องไม่ได้รูปคุณยาย · ไม่รู้ว่าเป็นใครใช้ภาพอัลบั้มที่ไม่มีหน้าคน */
function photoOf(elder?: Session): [src: string, alt: string, at: string] {
  const who = elder ? elder.relation || elder.elderName : "ยาย";
  if (/^(คุณ)?(ปู่|ตา|พ่อ|ลุง)/.test(who)) return ["grandpa-baby", "คุณปู่อุ้มหลานหัวเราะอยู่ในสวน", "50% 25%"];
  if (/^(คุณ)?(ย่า|ยาย|แม่|ป้า)/.test(who)) return ["granddaughter", "หลานสาวนั่งซบไหล่คุณยาย", "62% 30%"];
  return ["photo-album", "มือของผู้สูงอายุถืออัลบั้มภาพเก่า", "50% 50%"];
}

/** งานถัดไปหนึ่งอย่าง ปุ่มทองปุ่มเดียวของหน้า */
function NextPanel({ step, elder }: { step: NextStep; elder?: Session }) {
  const [src, alt, at] = photoOf(elder);
  return (
    <Panel title="ทำต่อตอนนี้" flush>
      <div className="grid md:grid-cols-[1fr_17rem] lg:grid-cols-[1fr_12rem] xl:grid-cols-[1fr_17rem]">
        <div className="p-5 sm:p-7">
          <h3 className="font-serif text-[1.6rem] leading-snug text-earth-900 sm:text-[1.9rem]">
            <Phrases>{step.title}</Phrases>
          </h3>
          {step.body && <p className="mt-1.5 text-lg text-earth-700"><Phrases>{step.body}</Phrases></p>}
          <div className="mt-5 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <Link
              href={step.href}
              className="btn-warm inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-8 text-lg font-medium transition"
            >
              {step.at < 2 && <Mic size={20} />} {step.cta} {step.at >= 2 && <ArrowRight size={19} />}
            </Link>
            {step.alt && (
              <Link
                href={step.alt.href}
                className="inline-flex min-h-12 items-center justify-center px-3 text-lg text-earth-800 underline underline-offset-4"
              >
                {step.alt.label}
              </Link>
            )}
          </div>
        </div>
        {/* มือถือ: ภาพอยู่ล่าง ปุ่มจึงอยู่ในจอแรกเสมอ */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/img/${src}.webp`}
          alt={alt}
          width={900}
          height={600}
          className="h-44 w-full object-cover sm:h-56 md:h-full"
          style={{ objectPosition: at }}
        />
      </div>
    </Panel>
  );
}

/** หัวข้อทั้งหมดของผู้เล่าคนที่เลือก บอกด้วยว่าเรื่องไหนเล่าไปแล้ว */
function TopicsPanel({
  title,
  topics,
  base,
  clips = [],
  chapters = [],
}: {
  title: string;
  topics: Topic[];
  /** หน้าที่จะไปต่อ เติม ?topic= ให้เอง */
  base: string;
  clips?: Clip[];
  chapters?: Chapter[];
}) {
  const items = topics.map((t) => {
    const told = clips.filter((c) => (c.topic ? c.topic === t.title : t.questions.some((q) => q.text === c.question))).length;
    return {
      id: t.id,
      title: t.title,
      href: `${base}?topic=${t.id}`,
      done: chapters.some((c) => c.title === t.title),
      note: told ? `เล่าแล้ว ${told} เรื่อง` : "",
    };
  });
  // เรื่องที่ครอบครัวตั้งชื่อเองและเริ่มเล่าไปแล้ว
  const own = [...new Set(clips.map((c) => c.topic))].filter((x): x is string => Boolean(x) && !topics.some((t) => t.title === x));
  for (const title of own)
    items.push({
      id: title,
      title,
      href: `${base}?title=${encodeURIComponent(title)}`,
      done: chapters.some((c) => c.title === title),
      note: `เล่าแล้ว ${clips.filter((c) => c.topic === title).length} เรื่อง`,
    });
  return (
    <Panel title={title}>
      <ul className="max-sm:-my-3 max-sm:divide-y max-sm:divide-paper-300 sm:grid sm:auto-rows-fr sm:grid-cols-2 sm:gap-3 xl:grid-cols-3">
        {items.map((t) => (
          <li key={t.id}>
            <TopicLink href={t.href} title={t.title} note={t.done ? "เป็นบทแล้ว" : t.note} done={t.done}>
              <TopicIcon id={t.id} size={28} />
            </TopicLink>
          </li>
        ))}
      </ul>
      {/* ฟอร์มธรรมดาของเบราว์เซอร์ ไปที่ ?title= — ใช้ได้แม้ JS ยังโหลดไม่เสร็จ */}
      <form action={base} className="mt-4 flex gap-2.5 border-t border-paper-300 pt-5">
        <input name="title" required maxLength={60} className={inputClass} aria-label="ตั้งชื่อเรื่องเอง" placeholder="ตั้งเรื่องเอง เช่น ตอนบวช" />
        <button className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-gold-400 px-5 text-lg font-medium text-earth-900 transition hover:bg-gold-200">
          <Plus size={18} /> เริ่ม
        </button>
      </form>
    </Panel>
  );
}

function TopicLink({
  href,
  title,
  note,
  done,
  children,
}: {
  href: string;
  title: string;
  note: string;
  done?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex h-full min-h-16 items-center gap-3 transition max-sm:py-2 sm:min-h-18 sm:rounded-2xl sm:border sm:border-paper-400 sm:px-3 sm:py-2.5 sm:hover:border-gold-500 sm:hover:bg-gold-200/30"
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gold-200/70 text-gold-600">{children}</span>
      <span className="min-w-0 max-sm:flex max-sm:flex-1 max-sm:items-center max-sm:justify-between max-sm:gap-3">
        <span className="block leading-snug font-semibold text-earth-900"><Phrases>{title}</Phrases></span>
        {note && (
          <span className={clsx("flex shrink-0 items-center gap-1 sm:mt-0.5", done ? "text-verified-600" : "text-earth-700")}>
            {done && <Check size={16} strokeWidth={2.5} aria-hidden />}
            {note}
          </span>
        )}
      </span>
      <ChevronRight size={18} className="shrink-0 text-earth-500 sm:hidden" aria-hidden />
    </Link>
  );
}

/** หนังสือของทุกท่านในบ้าน หนึ่งท่านหนึ่งเล่ม · ไม่เปลี่ยนตามผู้เล่าที่เลือก เพราะแท็บ "หนังสือ" พามาที่นี่ตรง ๆ */
function BooksPanel({ chapters, sessions, covers }: { chapters: Chapter[]; sessions: Session[]; covers: Record<string, string> }) {
  const books = sessions.flatMap((s) => {
    const mine = chapters.filter((c) => c.sessionId === s.id);
    return mine.length ? [{ s, ready: mine.filter((c) => c.approved), waiting: mine.filter((c) => !c.approved) }] : [];
  });
  return (
    <Panel id="books" title="หนังสือของครอบครัว" className="grow">
      {books.length === 0 ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/img/book-sample.jpg"
            alt="หนังสือตัวอย่างเปิดอยู่ มีรูปเต็มหน้า ประโยคที่ท่านพูด และลายเสียง"
            width={1200}
            height={848}
            loading="lazy"
            className="h-auto w-full rounded-xl border border-paper-300"
          />
          <Link href={DEMO_BOOK} className={BOOK_BUTTON}>
            <BookOpen size={18} /> ดูหนังสือตัวอย่าง
          </Link>
        </>
      ) : (
        <ul>
          {books.map(({ s, ready, waiting }) => (
            <li key={s.id} className="border-paper-300 not-first:mt-6 not-first:border-t not-first:pt-6">
              <div className="flex items-center gap-5">
                <span className="block aspect-[148/210] w-26 shrink-0 overflow-hidden rounded-r-md rounded-l-sm shadow-[0_14px_22px_-13px_rgba(87,70,52,0.8)]" aria-hidden>
                  <BookCover name={s.elderName} title={s.bookTitle || (ready.length === 1 ? ready[0].title : "เรื่องที่ท่านเล่าไว้")} photo={covers[s.id]} />
                </span>
                <div className="min-w-0">
                  <h3 className="font-serif text-xl leading-snug text-earth-900">
                    <Phrases>{`หนังสือของ${s.elderName}`}</Phrases>
                  </h3>
                  <p className="mt-0.5 text-earth-700">{ready.length ? `${ready.length} บท` : "ยังไม่มีบทที่ตรวจแล้ว"}</p>
                  {ready.length > 0 && (
                    <Link href={`/cover/${s.id}`} className="mt-1 inline-flex min-h-11 items-center gap-2 font-medium text-gold-600 underline underline-offset-4">
                      <ImagePlus size={18} /> {covers[s.id] ? "จัดเล่ม" : "ใส่รูปปก"}
                    </Link>
                  )}
                </div>
              </div>
              {waiting.map((c) => (
                <Link key={c.id} href={`/review/${c.id}`} className={BOOK_BUTTON}>
                  <ClipboardCheck size={18} className="shrink-0" /> ตรวจบท{c.title}
                </Link>
              ))}
              {ready.length > 0 && (
                <Link href={`/book/${s.bookToken ?? ready[0].shareToken}`} className={BOOK_BUTTON}>
                  <BookOpen size={18} className="shrink-0" /> <span className="whitespace-nowrap">เปิดหนังสือ</span>
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const BOOK_BUTTON =
  "mt-4 flex min-h-13 items-center justify-center gap-2 rounded-2xl border-2 border-gold-400 px-5 text-lg font-medium text-earth-900 transition hover:bg-gold-200";
