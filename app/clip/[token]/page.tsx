import { getSharedBook, track } from "@/lib/store";
import { demoChapter, demoClips, demoSession, PLACEHOLDER_AUDIO } from "@/lib/demo";
import LinkProblem from "@/components/LinkProblem";
import ClipPlayer from "./ClipPlayer";

/**
 * ปลายทางของ QR ในหนังสือ — หน้าที่กรรมการจะเห็นบนมือถือตัวเอง
 *
 * ออกแบบให้เล็ก เรียบ ไม่มีอะไรให้กดผิด เพราะคนที่เปิดหน้านี้
 * ถือหนังสืออยู่ในมืออีกข้าง และต้องการแค่ "ได้ยินเสียงท่าน"
 *
 * ?c=<clipId>  ฟังเฉพาะคลิปนั้น (QR ข้างย่อหน้า)
 * ?t=<ms>      เริ่มเล่นที่วินาทีของย่อหน้านั้นพอดี
 */
export default async function ClipPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ c?: string; t?: string }>;
}) {
  const { token } = await params;
  const { c, t } = await searchParams;

  /**
   * ทางเดินสำหรับข้อมูลตัวอย่าง = demo mode
   * ทำให้ QR บนหน้า landing และในหนังสือตัวอย่างสแกนได้จริงโดยไม่ต้องมีฐานข้อมูล
   * และถ้าวัน pitch เน็ตหรือ Supabase ล่ม ยังมีเส้นทางให้กรรมการสแกนได้
   */
  if (token === demoChapter.shareToken) {
    const picked = c ? demoClips.filter((x) => x.id === c) : demoClips;
    return (
      <ClipPlayer
        clips={picked.length > 0 ? picked : demoClips}
        elderName={demoSession.elderName}
        relation={demoSession.relation}
        chapterTitle={demoChapter.title}
        bookHref={`/book/${token}`}
        startMs={t ? Number(t) : undefined}
        sample={PLACEHOLDER_AUDIO}
      />
    );
  }

  const shared = await getSharedBook(token);
  const chapter = shared?.chapter;
  // คนที่มาถึงหน้านี้คือคนที่สแกน QR ในหนังสือ — บอกว่าหนังสือถูกส่งต่อจริงหรือไม่
  if (chapter?.approved) track("qr_opened", { sessionId: chapter.sessionId });
  if (!chapter || !chapter.approved) {
    return (
      <LinkProblem
        title="ลิงก์นี้ยังเปิดฟังไม่ได้"
        body="ครอบครัวอาจยังตรวจไม่เสร็จ หรือยกเลิกลิงก์นี้ไปแล้ว ลองขอลิงก์ใหม่จากคนที่ส่งให้คุณ"
      />
    );
  }

  const { clips, session } = shared!;

  const chosen = c ? clips.filter((x) => x.id === c) : clips;

  return (
    <ClipPlayer
      clips={chosen.length > 0 ? chosen : clips}
      elderName={session?.elderName ?? "ท่าน"}
      relation={session?.relation ?? ""}
      chapterTitle={chapter.title}
      bookHref={`/book/${token}`}
      startMs={t ? Number(t) : undefined}
    />
  );
}
