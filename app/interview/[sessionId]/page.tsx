import Link from "next/link";
import { getSession, listChaptersOfSession, listClips, listTopics, myProfile } from "@/lib/store";
import { cleanTitle, clipsForTopic, ownTopic } from "@/lib/journey";
import { hasGemini } from "@/lib/env";
import { currentUser } from "@/lib/supabase/server";
import { speakerFor } from "@/lib/speaker";
import InterviewClient from "./InterviewClient";

/**
 * หน้าอัดเสียง — ดึงข้อมูลฝั่ง server แล้วส่งให้ client component ทำงานต่อ
 * ?topic=id จากชุดคำถาม หรือ ?title=ชื่อเรื่องที่ครอบครัวตั้งเอง
 */
export default async function InterviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ topic?: string; title?: string }>;
}) {
  const { sessionId } = await params;
  const sp = await searchParams;
  const session = await getSession(sessionId);

  if (!session) {
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-serif text-2xl text-earth-900">ไม่พบผู้เล่าคนนี้</h1>
        <p className="mt-3 text-earth-700">ลิงก์อาจไม่ครบ หรืออยู่ในอีกบัญชีหนึ่ง</p>
        <Link href="/library" className="mt-6 inline-block rounded-2xl btn-warm px-5 py-3 font-medium">
          ไปหน้าหลัก
        </Link>
      </main>
    );
  }

  const [topics, clips, chapters, user, me] = await Promise.all([
    listTopics(),
    listClips(sessionId),
    listChaptersOfSession(sessionId),
    currentUser(),
    myProfile(),
  ]);
  const title = cleanTitle(sp.title);
  const topic = title
    ? ownTopic(title, topics)
    : (topics.find((t) => t.id === (sp.topic ?? session.topic)) ?? topics[0]);

  return (
    <InterviewClient
      // เปลี่ยนเรื่อง = เริ่มหน้าใหม่ ไม่ให้คำถามหรือผลของเรื่องเก่าค้าง
      key={topic.title}
      elder={{ id: session.id, name: session.elderName }}
      speaker={speakerFor(me?.speaker, session.relation)}
      topic={topic}
      topics={topics.map(({ id, title }) => ({ id, title }))}
      // คำถามที่ AI เคยเสนอจากทุกเรื่องที่ท่านเล่า ใหม่สุดก่อน ตัดข้อที่ถามไปแล้ว
      followUps={[...new Set(clips.toReversed().flatMap((c) => c.nextQuestions))]
        .filter((q) => !clips.some((c) => c.question === q))
        .slice(0, 6)}
      initialClips={clipsForTopic(clips, topic.title, topics, chapters)}
      draftId={chapters.find((c) => c.title === topic.title && !c.approved)?.id}
      homeHref={user ? `/library?who=${session.id}` : "/"}
      demo={!hasGemini()}
    />
  );
}
