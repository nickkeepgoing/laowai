import { redirect } from "next/navigation";
import LinkProblem from "@/components/LinkProblem";
import { buildBook } from "@/lib/book";
import { SITE_URL } from "@/lib/env";
import { getDesign, getSession, getSharedBook, listTopics } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import BookEditor from "./BookEditor";

export const metadata = { title: "จัดหน้า — เล่าไว้" };
export const dynamic = "force-dynamic";

/** จัดหน้าหนังสือทีละชิ้น ย้าย ย่อ ซ้อน เอาออก — เฉพาะเจ้าของ */
export default async function EditPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  if (!(await currentUser())) redirect(`/login?next=${encodeURIComponent(`/cover/${sessionId}/edit`)}`);
  const session = await getSession(sessionId);
  const shared = session?.bookToken ? await getSharedBook(session.bookToken) : null;
  if (!shared?.whole) return <LinkProblem title="ไม่พบหนังสือเล่มนี้" body="ลิงก์อาจไม่ครบ หรืออยู่ในอีกบัญชีหนึ่ง" />;
  // ยังไม่มีบทที่ยืนยัน = ยังไม่มีอะไรให้จัด
  if (!shared.chapters.length) redirect(`/cover/${sessionId}`);
  const [topics, { rev }] = await Promise.all([listTopics(), getDesign(sessionId)]);
  return (
    <BookEditor
      sessionId={sessionId}
      book={buildBook(shared, topics, { all: true })}
      rev={rev}
      bookHref={`/book/${session!.bookToken}`}
      clipUrl={`${SITE_URL}/clip/${session!.bookToken}`}
    />
  );
}
