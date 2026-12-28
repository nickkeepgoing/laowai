import Link from "next/link";
import { getSession, listChaptersOfSession, listClips, listTopics } from "@/lib/store";
import { clipsForTopic } from "@/lib/journey";
import { runtimeMode } from "@/lib/env";
import { currentUser } from "@/lib/supabase/server";
import InterviewClient from "./InterviewClient";

/**
 * หน้าสัมภาษณ์ — ดึง session ฝั่ง server แล้วส่งให้ client component ทำงานต่อ
 * แยกแบบนี้เพราะการอัดเสียงต้องอยู่ฝั่ง browser แต่การอ่านฐานข้อมูลควรอยู่ฝั่ง server
 */
export default async function InterviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ topic?: string }>;
}) {
  const { sessionId } = await params;
  const { topic } = await searchParams;

  const session = await getSession(sessionId);

  if (!session) {
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-serif text-2xl text-earth-900">ไม่พบการสัมภาษณ์นี้</h1>
        <p className="mt-3 text-earth-700">
          ลิงก์อาจไม่ครบ หรือเรื่องนี้อยู่ในอีกบัญชีหนึ่ง ลองเปิดจากคลังความทรงจำดูนะคะ
        </p>
        <Link
          href="/library"
          className="mt-6 inline-block rounded-2xl btn-warm px-5 py-3 font-medium"
        >
          ไปคลังความทรงจำ
        </Link>
      </main>
    );
  }

  const [topics, clips, chapters] = await Promise.all([
    listTopics(),
    listClips(sessionId),
    listChaptersOfSession(sessionId),
  ]);
  const chosen = topics.find((t) => t.id === (topic ?? session.topic)) ?? topics[0];

  return <InterviewClient session={session} topic={chosen} draftId={chapters.find((c) => c.title === chosen.title && !c.approved)?.id}
      initialClips={clipsForTopic(clips, chosen.title, topics, chapters)} homeHref={(await currentUser()) ? "/library" : "/"} mode={runtimeMode()} />;
}
