import Link from "next/link";
import { getChapter, getSession, listChaptersOfSession, listClips, listPhotos, listTopics } from "@/lib/store";
import { clipsForTopic } from "@/lib/journey";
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
          ลิงก์อาจไม่ครบ หรืออยู่ในอีกบัญชีหนึ่ง
        </p>
        <Link
          href="/library"
          className="mt-6 inline-block rounded-2xl btn-warm px-5 py-3 font-medium"
        >
          ไปหน้าหลัก
        </Link>
      </main>
    );
  }

  const [clips, session, topics, chapters, photos] = await Promise.all([
    listClips(chapter.sessionId),
    getSession(chapter.sessionId),
    listTopics(),
    listChaptersOfSession(chapter.sessionId),
    listPhotos(chapter.sessionId),
  ]);

  return (
    <ReviewClient
      chapter={chapter}
      // เฉพาะเสียงของบทนี้ ไม่ปนเรื่องของหัวข้ออื่น
      clips={clipsForTopic(clips, chapter.title, topics, chapters)}
      elderName={session?.elderName ?? "ท่าน"}
      region={session?.region}
      bookToken={session?.bookToken ?? chapter.shareToken}
      photos={photos.filter((p) => p.clipId)}
    />
  );
}
