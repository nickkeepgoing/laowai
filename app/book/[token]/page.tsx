import Link from "next/link";
import { SITE_URL } from "@/lib/env";
import { buildBook } from "@/lib/book";
import { currentUser } from "@/lib/supabase/server";
import { getSession, getSharedBook, listTopics, track } from "@/lib/store";
import { demoChapter, demoShared, PLACEHOLDER_AUDIO } from "@/lib/demo";
import LinkProblem from "@/components/LinkProblem";
import BookReader from "./BookReader";

/**
 * หนังสือชีวิต — เปิดได้สองแบบด้วยหน้าเดียวกัน
 *   ลิงก์ของทั้งเล่ม   ทุกบทที่ครอบครัวยืนยันแล้ว ยืนยันบทใหม่เมื่อไรเล่มหนาขึ้นเอง
 *   ลิงก์รายบท        ที่เคยส่งไปก่อนมีเล่มรวม ยังเปิดได้และเห็นแค่บทนั้น
 *
 * ทำด้วย HTML + พิมพ์จากเบราว์เซอร์ ไม่ใช่ react-pdf โดยเจตนา
 * react-pdf จัดสระกับวรรณยุกต์ไทยซ้อนผิดตำแหน่ง (สื่อ ปู่ ก๊อง) และตัดบรรทัดกลางคำ
 */
export default async function BookPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const isDemo = token === demoChapter.shareToken;
  const shared = isDemo ? demoShared : await getSharedBook(token);

  if (!shared) {
    return (
      <LinkProblem
        title="ไม่พบหนังสือเล่มนี้"
        body="ลิงก์อาจไม่ครบ หรือครอบครัวยกเลิกลิงก์นี้ไปแล้ว ลองขอลิงก์ใหม่จากคนที่ส่งให้คุณ"
      />
    );
  }

  const user = await currentUser();
  const owner = !isDemo && Boolean(shared.session && (await getSession(shared.session.id)));

  if (shared.chapters.length === 0) {
    // คนนอกที่ได้ลิงก์มาต้องไม่เห็นปุ่มที่กดแล้วเจอ "ไม่พบบทนี้"
    if (!owner) {
      return (
        <LinkProblem
          title="หนังสือเล่มนี้ยังไม่พร้อมเปิดอ่าน"
          body="ครอบครัวกำลังตรวจเนื้อหาอยู่ ตรวจเสร็จแล้วเปิดลิงก์เดิมนี้ได้เลย"
        />
      );
    }
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-serif text-2xl text-earth-900">เหลืออีกขั้นเดียว ก่อนเป็นหนังสือ</h1>
        <p className="mt-3 text-earth-700">อ่านทวนและกดยืนยันบทก่อน แล้วทุกคนที่มีลิงก์จะเปิดอ่านได้</p>
        <Link
          href={shared.draft ? `/review/${shared.draft.id}` : `/library?who=${shared.session?.id}`}
          className="mt-6 inline-flex min-h-14 items-center rounded-2xl btn-warm px-6 font-medium transition"
        >
          {shared.draft ? "ไปหน้าตรวจ" : "ไปหน้าหลัก"}
        </Link>
      </main>
    );
  }

  // ขั้นสุดท้ายของ funnel — ไม่นับหนังสือตัวอย่าง เพราะไม่ใช่ครอบครัวจริง
  if (!isDemo) track("book_opened", { sessionId: shared.session?.id ?? null });

  return (
    <BookReader
      book={buildBook(shared, await listTopics(), { sample: isDemo && PLACEHOLDER_AUDIO })}
      clipUrl={`${SITE_URL}/clip/${token}`}
      backHref={user ? "/library" : "/"}
      editHref={owner && user ? `/cover/${shared.session!.id}` : undefined}
    />
  );
}
