import Link from "next/link";
import { countCorrections, getChapter, getSession, listClips } from "@/lib/store";
import { SITE_URL } from "@/lib/env";
import ReviewClient from "./ReviewClient";

export default async function ReviewPage({
  params,
}: {
  params: Promise<{ chapterId: string }>;
}) {
  const { chapterId } = await params;
  const chapter = await getChapter(chapterId);

  if (!chapter) {
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-serif text-2xl text-earth-900">ไม่พบบทนี้</h1>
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

  const [clips, session, pairs] = await Promise.all([
    listClips(chapter.sessionId),
    getSession(chapter.sessionId),
    countCorrections(),
  ]);

  return (
    <ReviewClient
      chapter={chapter}
      clips={clips}
      elderName={session?.elderName ?? "ท่าน"}
      region={session?.region}
      initialPairs={pairs}
      siteUrl={SITE_URL}
    />
  );
}
