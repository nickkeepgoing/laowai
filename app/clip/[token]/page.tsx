import { getSharedBook, listTopics, track } from "@/lib/store";
import { buildBook } from "@/lib/book";
import { demoChapter, demoShared, PLACEHOLDER_AUDIO } from "@/lib/demo";
import LinkProblem from "@/components/LinkProblem";
import ClipPlayer from "./ClipPlayer";

/**
 * ปลายทางของ QR ในหนังสือ
 *
 * คนที่เปิดหน้านี้ถือหนังสืออยู่ในมืออีกข้าง จึงได้เรื่องที่สแกนทันที: รูป ปุ่มฟังใหญ่ ข้อความให้อ่านตาม
 *
 * ?c=<ส่วนต้นของรหัสคลิป>  เรื่องที่สแกน · ไม่มี = เริ่มที่เรื่องแรกของเล่ม
 * ?t=<ms>                  QR รุ่นเก่าข้างย่อหน้า เริ่มที่วินาทีนั้น
 */
export default async function ClipPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ c?: string | string[]; t?: string | string[] }>;
}) {
  const { token } = await params;
  const { c, t } = await searchParams;
  // เล่มตัวอย่างเปิดได้แม้ไม่มีฐานข้อมูล QR บนหน้าแรกจึงสแกนได้เสมอ
  const isDemo = token === demoChapter.shareToken;
  const shared = isDemo ? demoShared : await getSharedBook(token);

  if (!shared?.chapters.length) {
    return (
      <LinkProblem
        title="ลิงก์นี้ยังเปิดฟังไม่ได้"
        body="ครอบครัวอาจยังตรวจไม่เสร็จ หรือยกเลิกลิงก์นี้ไปแล้ว ลองขอลิงก์ใหม่จากคนที่ส่งให้คุณ"
      />
    );
  }
  // คนที่มาถึงหน้านี้คือคนที่สแกน QR ในหนังสือ — บอกว่าหนังสือถูกส่งต่อจริงหรือไม่
  if (!isDemo) track("qr_opened", { sessionId: shared.session?.id ?? null });

  const ms = Number(t);
  return (
    <ClipPlayer
      book={buildBook(shared, await listTopics(), { sample: isDemo && PLACEHOLDER_AUDIO })}
      scanned={typeof c === "string" && c.length >= 6 ? c : undefined}
      startMs={typeof t === "string" && Number.isFinite(ms) && ms > 0 ? ms : undefined}
      bookHref={`/book/${token}`}
    />
  );
}
