import { redirect } from "next/navigation";
import LinkProblem from "@/components/LinkProblem";
import { buildBook, isCover } from "@/lib/book";
import { getSession, getSharedBook, listChaptersOfSession, listPhotos, listTopics } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import CoverEditor from "./CoverEditor";

export const metadata = { title: "จัดเล่ม — เล่าไว้" };
export const dynamic = "force-dynamic";

/** จัดเล่ม — ทุกอย่างที่เป็นของทั้งเล่ม ไม่ใช่ของบทใดบทหนึ่ง: ปก ชื่อเล่ม คำจากครอบครัว การพิมพ์ และลิงก์ */
export default async function CoverPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  if (!(await currentUser())) redirect(`/login?next=${encodeURIComponent(`/cover/${sessionId}`)}`);
  const session = await getSession(sessionId);
  if (!session?.bookToken) return <LinkProblem title="ไม่พบหนังสือเล่มนี้" body="ลิงก์อาจไม่ครบ หรืออยู่ในอีกบัญชีหนึ่ง" />;

  const [shared, topics, chapters, photos] = await Promise.all([
    getSharedBook(session.bookToken),
    listTopics(),
    listChaptersOfSession(sessionId),
    listPhotos(sessionId),
  ]);
  const book = shared && buildBook(shared, topics);
  return (
    <CoverEditor
      sessionId={sessionId}
      bookToken={session.bookToken}
      elderName={session.elderName}
      // ช่องกรอกต้องได้ค่าที่พิมพ์ไว้จริง ไม่ใช่ค่าที่จัดบรรทัดแล้วใน buildBook
      saved={{ title: session.bookTitle ?? "", note: session.bookNote ?? "", by: session.bookBy ?? "" }}
      autoTitle={(book && buildBook({ ...shared, session: { ...shared.session!, bookTitle: "" } }, topics).title) || "เรื่องที่ท่านเล่าไว้"}
      cover={photos.find(isCover) ?? null}
      arranged={book?.design ? book : null}
      quote={book?.chapters.find((c) => c.quote)?.quote ?? null}
      chapters={[
        ...(book?.chapters ?? []).map((c) => ({ id: c.id, title: c.title, photos: c.stories.flatMap((s) => s.lines.flatMap((l) => l.photos)).length, ready: true })),
        ...chapters.filter((c) => !c.approved).map((c) => ({ id: c.id, title: c.title, photos: 0, ready: false })),
      ]}
    />
  );
}
