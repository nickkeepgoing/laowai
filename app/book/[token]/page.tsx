import Link from "next/link";
import QRBox from "@/components/QRBox";
import { SITE_URL } from "@/lib/env";
import { currentUser } from "@/lib/supabase/server";
import { getChapter, getSharedBook, track } from "@/lib/store";
import { demoBook, demoChapter, demoClips, demoSession, PLACEHOLDER_AUDIO } from "@/lib/demo";
import { indexClaims, paragraphAudioAnchor } from "@/lib/verify";
import LinkProblem from "@/components/LinkProblem";
import BookReader from "./BookReader";

/**
 * หนังสือชีวิต — มีสองร่างในหน้าเดียว
 *
 *   บนจอ    → <BookReader> เปิดทีละหน้าเหมือนหนังสือจริง กดย่อหน้าฟังเสียงได้
 *   ตอนพิมพ์ → layout A5 ด้านล่าง ซึ่งซ่อนอยู่บนจอและโผล่เฉพาะตอนสั่งพิมพ์
 *
 * ทำไมต้องแยกสองร่าง:
 * หนังสือที่พลิกได้ทำให้คนรู้สึกว่าได้ของที่ระลึก ไม่ใช่ไฟล์เอกสาร
 * แต่กระดาษจริงพลิกเองอยู่แล้ว สิ่งที่หน้ากระดาษต้องการคือ QR ข้างย่อหน้า
 * ยัดทั้งสองอย่างไว้ในโครงเดียวจะได้ของที่ทั้งอ่านไม่สนุกและพิมพ์ออกมาไม่สวย
 *
 * ทำด้วย HTML + @media print ไม่ใช่ react-pdf โดยเจตนา
 * react-pdf ไม่รองรับ complex text shaping ของไทย — สระกับวรรณยุกต์จะซ้อนผิดตำแหน่ง
 * (สื่อ ปู่ ก๊อง) และตัดบรรทัดกลางคำ ส่วนเบราว์เซอร์ทำถูก 100%
 *
 * QR ท้ายบท = นาทีทองตอน demo กรรมการสแกนด้วยมือถือตัวเองแล้วได้ยินเสียงจริง
 */
export default async function BookPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  // ทางเดินข้อมูลตัวอย่าง = demo mode (ดูเหตุผลใน app/clip/[token]/page.tsx)
  const isDemo = token === demoChapter.shareToken;
  const shared = isDemo ? null : await getSharedBook(token);
  const chapter = isDemo ? demoBook : shared?.chapter;

  if (!chapter) {
    return (
      <LinkProblem
        title="ไม่พบหนังสือเล่มนี้"
        body="ลิงก์อาจไม่ครบ หรือครอบครัวยกเลิกลิงก์นี้ไปแล้ว ลองขอลิงก์ใหม่จากคนที่ส่งให้คุณ"
      />
    );
  }

  if (!chapter.approved) {
    // getChapter คืนค่าเฉพาะคนที่มีสิทธิ์ คนนอกที่ได้ลิงก์มาจึงไม่เห็นปุ่มที่กดแล้วเจอ "ไม่พบบทนี้"
    if (!(await getChapter(chapter.id))) {
      return (
        <LinkProblem
          title="หนังสือเล่มนี้ยังไม่พร้อมเปิดอ่าน"
          body="ครอบครัวกำลังตรวจเนื้อหาอยู่ ตรวจเสร็จแล้วเปิดลิงก์เดิมนี้ได้เลย"
        />
      );
    }
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-serif text-2xl text-earth-900">
          เหลืออีกขั้นเดียว ก่อนเป็นหนังสือ
        </h1>
        <p className="mt-3 text-earth-700">
          อ่านทวนและกดยืนยันบทนี้ก่อน แล้วทุกคนที่มีลิงก์จะเปิดอ่านได้
        </p>
        <Link
          href={`/review/${chapter.id}`}
          className="mt-6 inline-flex min-h-14 items-center rounded-2xl btn-warm px-6 font-medium transition"
        >
          ไปหน้าตรวจ
        </Link>
      </main>
    );
  }

  // ขั้นสุดท้ายของ funnel — ไม่นับหนังสือตัวอย่าง เพราะไม่ใช่ครอบครัวจริง
  if (!isDemo) track("book_opened", { sessionId: chapter.sessionId });

  const [clips, session] = isDemo
    ? [demoClips, demoSession]
    : [shared?.clips ?? [], shared?.session ?? null];

  const elderName = session?.elderName ?? "ท่าน";
  const relation = session?.relation ?? "";
  const byId = indexClaims(clips.flatMap((c) => c.claims));
  const clipOfClaim: Record<string, string> = {};
  for (const c of clips) for (const cl of c.claims) clipOfClaim[cl.id] = c.id;

  const chapterUrl = `${SITE_URL}/clip/${token}`;

  // แผนที่ claim → คลิป ใช้ได้ทั้งฝั่งจอและฝั่งพิมพ์
  const audioOf = (claimIds: string[]) => {
    const p = { claimIds } as {
      claimIds: string[];
      id: string;
      text: string;
      flags: string[];
    };
    const anchor = paragraphAudioAnchor(p, byId);
    if (!anchor) return null;
    const clipId = clipOfClaim[anchor.id];
    const clip = clips.find((c) => c.id === clipId);
    return clip
      ? { clipId, audioUrl: clip.audioUrl, startMs: anchor.startMs }
      : null;
  };

  const readerParagraphs = chapter.paragraphs.map((p) => {
    const a = audioOf(p.claimIds);
    return {
      id: p.id,
      text: p.text,
      audioUrl: a?.audioUrl ?? null,
      startMs: a?.startMs ?? 0,
    };
  });

  return (
    <div className="paper min-h-screen">
      {/* ── บนจอ: หนังสือที่เปิดได้จริง ── */}
      <BookReader
        elderName={elderName}
        relation={relation}
        chapterTitle={chapter.title}
        paragraphs={readerParagraphs}
        chapterUrl={chapterUrl}
        sample={isDemo && PLACEHOLDER_AUDIO}
        backHref={(await currentUser()) ? "/library" : "/"}
      />

      {/* ── ตอนสั่งพิมพ์: หน้า A5 พร้อม QR ข้างย่อหน้า ── */}
      <article className="print-only px-8 py-14 print:px-0 print:py-0">
        {/* ── ปก ── */}
        <header className="page-break mb-16 text-center">
          <p className="text-sm tracking-[0.3em] text-[#8a7a63] uppercase">
            เล่าไว้
          </p>
          <h1 className="mt-10 font-serif text-4xl leading-tight text-[#231c14]">
            {elderName}
          </h1>
          {relation && <p className="mt-3 text-[#6b5c48]">{relation}</p>}
          <div className="mx-auto my-10 h-px w-16 bg-[#c9b89c]" />
          <h2 className="font-serif text-2xl text-[#3d3124]">
            {chapter.title}
          </h2>
          <p className="mt-10 text-sm text-[#8a7a63]">
            เรื่องเล่าด้วยเสียงของท่านเอง · {chapter.paragraphs.length} ย่อหน้า
            <br />
            ทุกย่อหน้าในเล่มนี้มาจากถ้อยคำที่ท่านพูดจริง
          </p>
        </header>

        {/* ── เนื้อบท ── */}
        <section className="book-body">
          <h2 className="mb-8 font-serif text-2xl text-[#231c14]">
            {chapter.title}
          </h2>

          {chapter.paragraphs.map((p) => {
            const anchor = paragraphAudioAnchor(p, byId);
            const clipId = anchor ? clipOfClaim[anchor.id] : null;
            return (
              <div key={p.id} className="mb-6 flex items-start gap-4">
                <p className="flex-1 font-serif text-[15pt] leading-[1.9] text-[#231c14]">
                  {p.text}
                </p>
                {clipId && anchor && (
                  <div className="mt-1 shrink-0 print:block">
                    <QRBox
                      value={`${chapterUrl}?c=${clipId}&t=${anchor.startMs}`}
                      size={44}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* ── ท้ายบท: QR ใหญ่ ── */}
        <footer className="mt-20 border-t border-[#d9cdb9] pt-10 text-center">
          <h3 className="font-serif text-xl text-[#231c14]">
            ฟังเสียงของ{elderName}
          </h3>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-[#6b5c48]">
            {isDemo && PLACEHOLDER_AUDIO ? "สแกนเพื่อลองฟังบทตัวอย่าง" : "สแกนเพื่อฟังเสียงจริงที่ท่านเล่าเรื่องในบทนี้"}
            <br />
            {isDemo && PLACEHOLDER_AUDIO ? "ยังใช้ไฟล์เสียงทดสอบ" : "เสียงนี้ไม่ได้สังเคราะห์ขึ้น เป็นเสียงของท่านเอง"}
          </p>
          <div className="mt-6 flex justify-center">
            <QRBox value={chapterUrl} size={132} caption={chapterUrl} />
          </div>
          <p className="mt-10 text-xs text-[#8a7a63]">
            จัดทำด้วย เล่าไว้ · ครอบครัวตรวจและยืนยันเนื้อหาแล้ว
          </p>
        </footer>
      </article>
    </div>
  );
}
