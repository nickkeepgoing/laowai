import Link from "next/link";
import { ArrowRight, BookOpen, Check, EyeOff, MessageCircleHeart, Mic, MicOff, Plus, Trash2, TriangleAlert } from "lucide-react";
import QRBox from "@/components/QRBox";
import SiteFooterLinks from "@/components/SiteFooterLinks";
import TopicIcon from "@/components/TopicIcon";
import { DEMO_BOOK } from "@/lib/chrome";
import { demoChapter } from "@/lib/demo";
import { SITE_URL } from "@/lib/env";
import type { Topic } from "@/lib/types";
import LandingHero from "./LandingHero";
import { QuestionPicker, StepTour } from "./LandingParts";

const H2 = "font-serif text-[1.9rem] leading-[1.35] text-earth-900 sm:text-[2.7rem] sm:leading-[1.3]";
const H3 = "font-serif text-2xl leading-snug text-earth-900 sm:text-[1.75rem]";
const TILE = "flex min-w-0 flex-col overflow-hidden rounded-[2rem] p-6 sm:p-8 lg:min-h-[20rem]";

/**
 * หน้าแรก — คนอ่านคือคนที่ "มีท่านให้ถาม": ลูกวัยทำงาน พ่อแม่ที่มีลูกเล็ก และหลานวัยเรียน
 *
 * ตอบคำถามในใจทีละข้อ ตามลำดับที่คนคิดจริง:
 *   ได้อะไร → ทำยังไง → ต่างจากอัดเสียงไว้เองตรงไหน → เหมาะกับบ้านเราไหม → ไว้ใจได้ไหม → เสียเงินไหม
 *
 * ไม่มีรีวิวหรือจำนวนผู้ใช้ เพราะยังไม่มีของจริง อย่าใส่ตัวเลขแต่ง
 */
export default function Landing({ topics, contactUrl }: { topics: Topic[]; contactUrl: string }) {
  const total = topics.reduce((n, t) => n + t.questions.length, 0);
  // ข้อเปิดของแต่ละหัวข้อ เป็นคำถามที่ถามได้ทั้งชายหญิงและไม่กระทบใจ
  const sample = ["work", "friends", "olddays", "festival", "childhood", "dreams"].flatMap((id) => {
    const t = topics.find((x) => x.id === id);
    const q = t?.questions.find((x) => !x.sensitive);
    return t && q ? [{ topicId: t.id, topic: t.title, text: q.text }] : [];
  });

  return (
    <main className="landing">
      <LandingHero />

      {/* ครอบตั้งแต่ใต้จอแรกลงไป แถบปุ่มล่าง (sticky) จึงไม่ซ้ำกับปุ่มใหญ่บนจอแรก */}
      <div>
      {/* ── ตัวเลขจริงจากในแอป (ไม่ใช่จำนวนผู้ใช้ ซึ่งยังไม่มี) ── */}
      <section aria-label="สรุปสั้น ๆ" className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {[
            [`${total}`, "คำถามพร้อมอ่าน ไม่ต้องคิดเอง", "bg-(--honey)", "speech"],
            [`${topics.length}`, "หัวข้อ ตั้งแต่วัยเด็กถึงวันนี้", "bg-(--peach)", "childhood"],
            ["1–3 นาที", "ต่อหนึ่งเรื่อง ท่านไม่เหนื่อย", "bg-(--mint)", "clock"],
            ["ฟรี", "ไม่ต้องผูกบัตร", "bg-(--sky)", "tag"],
          ].map(([n, label, bg, icon]) => (
            <div key={label} className={`rise group relative flex flex-col-reverse justify-end overflow-hidden rounded-3xl p-5 sm:p-6 ${bg}`}>
              <dt className="mt-1 text-earth-800">{label}</dt>
              <dd className="font-serif text-[2rem] leading-tight whitespace-nowrap text-earth-900 sm:text-[2.6rem]">{n}</dd>
              {/* มือถือช่องแคบ ภาพอยู่เหนือตัวเลข จอใหญ่ลอยมุมขวา */}
              <TopicIcon
                id={icon}
                size={54}
                className="transition duration-500 group-hover:scale-110 group-hover:-rotate-12 max-sm:mb-2 max-sm:h-11 max-sm:w-11 sm:absolute sm:top-4 sm:right-4"
              />
            </div>
          ))}
        </dl>
      </section>

      {/* ── ทำยังไง ── */}
      <section id="how" className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24">
        <div className="text-center">
          <h2 className={H2}>
            สี่ขั้น จบใน<span className="font-book text-[#a8690f]">บ่ายวันเดียว</span>ได้
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-lg text-earth-700">หยุดเมื่อไรเราจำไว้ให้ กลับมาแล้วบอกเลยว่าต้องทำอะไรต่อ</p>
        </div>
        <StepTour />
      </section>

      {/* ── ต่างตรงไหน ── */}
      <section id="proof" className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24">
        <div className="text-center">
          <h2 className={H2}>
            <span className="inline-block">อัดเสียงไว้เฉย ๆ ก็ได้</span>{" "}
            <span className="inline-block">
              แต่แบบนี้<span className="font-book text-[#a8690f]">มีคนเปิดฟัง</span>
            </span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-lg text-earth-700">สิ่งที่ได้เพิ่มจากการกดอัดไว้เอง</p>
        </div>

        <div className="mt-8 grid gap-4 sm:mt-10 lg:grid-cols-5">
          <div className={`${TILE} rise bg-(--honey) lg:col-span-3`}>
            <h3 className={H3}>อ่านย่อหน้าไหน กดฟังตรงนั้น</h3>
            <p className="mt-2 max-w-md text-lg text-earth-800">ไม่ต้องไล่หาในไฟล์ยาวเป็นชั่วโมง เสียงจริงของท่านอยู่ข้างทุกย่อหน้า</p>
            <Link
              href={DEMO_BOOK}
              className="mt-3 inline-flex min-h-12 w-fit items-center gap-2 font-medium text-earth-900 underline decoration-gold-500 decoration-2 underline-offset-6"
            >
              <BookOpen size={18} /> เปิดเล่มตัวอย่าง
            </Link>
            {/* ภาพจริงจากหน้าหนังสือตัวอย่าง */}
            <div className="elev-3 mx-auto mt-6 -mb-20 w-full max-w-xl overflow-hidden rounded-2xl border-8 border-paper-50 sm:-mb-28">
              {/* ขยายเกินกรอบนิดหนึ่ง ตัดขอบปกสีเข้มออก */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/img/book-sample.jpg"
                alt="หนังสือตัวอย่างเปิดอยู่สองหน้า มีปุ่มฟังเสียงข้างทุกย่อหน้า"
                width={1200}
                height={855}
                loading="lazy"
                className="h-auto w-full scale-[1.09]"
              />
            </div>
          </div>

          <div className={`${TILE} rise bg-(--mint) lg:col-span-2`}>
            <h3 className={H3}>AI แต่งเกิน มีสีเตือน</h3>
            <p className="mt-2 text-lg text-earth-800">ทุกย่อหน้าเทียบกับเสียงท่าน ส่วนที่ไม่ตรงให้คุณแก้หรือลบก่อนเป็นหนังสือ</p>
            <div aria-hidden className="elev-2 mt-auto mb-3 rounded-3xl bg-paper-50 p-5 text-[1.02rem] text-earth-900 max-lg:mt-6">
              บ้านหลังแรกของยายอยู่ริมคลองบางปะกง
              <span className="mt-3 flex items-center gap-2 border-t border-paper-300 pt-3 text-sm text-verified-600">
                <Check size={17} className="shrink-0" /> ตรงกับเสียงท่าน
              </span>
            </div>
            <div aria-hidden className="elev-2 rounded-3xl bg-paper-50 p-5 text-[1.02rem] leading-loose text-earth-900">
              ยายตื่นตีห้าไปช่วยแม่หาบขนม และ
              <mark className="mark-sweep rounded px-1 font-medium text-warn-900 underline decoration-warn-500 decoration-wavy underline-offset-4">
                รักช่วงเวลานั้นที่สุด
              </mark>
              <span className="mt-3 flex items-center gap-2 border-t border-paper-300 pt-3 text-sm text-warn-900">
                <TriangleAlert size={17} className="shrink-0" /> ไม่มีคำนี้ในเสียงท่าน
              </span>
            </div>
          </div>

          <div className={`${TILE} rise bg-(--peach) lg:col-span-2`}>
            <h3 className={H3}>คุยต่อได้ไม่มีเงียบ</h3>
            <p className="mt-2 text-lg text-earth-800">ท่านเล่าจบ เราคิดคำถามต่อจากเรื่องนั้นให้ทันที</p>
            <div aria-hidden className="mt-auto space-y-3 text-[1.02rem] text-earth-900 max-lg:mt-6">
              <p className="elev-2 w-fit max-w-[88%] rounded-3xl rounded-bl-md bg-paper-50 px-4 py-2.5">ตอนเด็กยายหาบขนมกล้วยไปขาย</p>
              <p className="chat-in btn-warm ml-auto w-fit max-w-[88%] rounded-3xl rounded-br-md px-4 py-2.5">ขนมกล้วยสูตรนั้นทำยังไงคะ</p>
            </div>
          </div>

          <div className={`${TILE} rise bg-(--sky) lg:col-span-3`}>
            <h3 className={H3}>พี่น้องอยู่ไกลก็ได้ฟัง</h3>
            <p className="mt-2 max-w-md text-lg text-earth-800">ส่งลิงก์ไปในกลุ่ม LINE ของบ้าน เปิดได้เลยไม่ต้องโหลดแอป เปลี่ยนใจก็ยกเลิกลิงก์ได้</p>
            <div className="mt-auto flex flex-wrap items-center gap-4 max-lg:mt-6">
              <div aria-hidden className="elev-2 flex min-w-0 flex-1 items-center gap-4 rounded-3xl bg-paper-50 p-4">
                <span className="grid h-14 w-12 shrink-0 place-items-center rounded-lg bg-gold-300 text-earth-900">
                  <BookOpen size={22} />
                </span>
                <span className="min-w-0">
                  <span className="block font-serif text-lg text-earth-900">เรื่องเล่าของยายสมจิต</span>
                  <span className="block text-earth-700">กดเพื่ออ่านและฟังเสียงยาย</span>
                </span>
              </div>
              <div className="flex items-center gap-3 max-lg:hidden">
                <QRBox value={`${SITE_URL}/clip/${demoChapter.shareToken}`} size={92} />
                <span className="w-24 text-sm text-earth-800">สแกนลองฟังตัวอย่าง</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── เหมาะกับบ้านเราไหม ── */}
      <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24">
        <h2 className={`${H2} text-center`}>
          บ้านคุณ<span className="font-book text-[#a8690f]">เริ่มจากเรื่องไหน</span>ดี
        </h2>
        <ul className="mt-8 grid gap-4 sm:mt-10 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ["นาน ๆ ได้กลับบ้านที", "มื้อเย็นมื้อเดียวก็ได้เรื่องแรก", "work", "bg-(--honey)"],
              ["มีลูกเล็ก", "ให้ลูกโตมาแล้วยังได้ยินปู่ย่าเล่าเอง", "parenting", "bg-(--sky)"],
              ["เป็นหลานวัยเรียน", "มีเรื่องคุยมากกว่า “กินข้าวหรือยัง”", "friends", "bg-(--peach)"],
              ["ติดใจฝีมือท่าน", "จดสูตรด้วยเสียงคนทำ", "recipe", "bg-(--mint)"],
            ] as const
          ).map(([who, why, id, bg]) => {
            const t = topics.find((x) => x.id === id);
            return (
              <li key={who} className="rise">
                <Link
                  href={t ? `/interview/new?topic=${t.id}` : "/interview/new"}
                  className="app-card group flex h-full items-center gap-4 p-5 sm:flex-col sm:items-start sm:p-6"
                >
                  <span className={`grid h-18 w-18 shrink-0 place-items-center rounded-3xl transition duration-300 group-hover:scale-110 group-hover:-rotate-6 ${bg}`}>
                    <TopicIcon id={id} size={50} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-serif text-xl text-earth-900">{who}</span>
                    <span className="mt-0.5 text-earth-700">{why}</span>
                    {t && (
                      <span className="mt-auto pt-3 font-medium text-gold-600 max-sm:pt-1">
                        เรื่อง{t.title} <ArrowRight size={17} className="inline transition group-hover:translate-x-1" />
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ── ไว้ใจได้ไหม ── */}
      <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24">
        <div className="grid overflow-hidden rounded-[2.25rem] bg-paper-200 lg:h-[34rem] lg:grid-rows-[100%] lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/img/grandma-smile.jpg"
            alt="คุณยายยิ้มกว้าง สวมงอบสาน"
            width={1000}
            height={1500}
            loading="lazy"
            className="h-72 w-full object-cover object-[50%_22%] sm:h-96 lg:h-full"
          />
          <div className="p-6 sm:p-10 lg:p-14">
            <h2 className={H2}>
              <span className="inline-block">เรื่องของบ้านคุณ</span>{" "}
              <span className="inline-block font-book text-[#a8690f]">เป็นของบ้านคุณ</span>
            </h2>
            <ul className="mt-7 grid gap-x-8 gap-y-6 sm:grid-cols-2">
              {[
                { I: MessageCircleHeart, t: "ท่านต้องอนุญาตก่อน", d: "ไม่มีคำยินยอมของท่าน ระบบไม่ให้เริ่มอัด" },
                { I: EyeOff, t: "เห็นเฉพาะคนที่คุณให้", d: "คนอื่นเปิดได้เมื่อมีลิงก์จากคุณเท่านั้น" },
                { I: Trash2, t: "ลบแล้วหายจริง", d: "ทั้งเสียง ข้อความ และย่อหน้าในหนังสือ" },
                { I: MicOff, t: "ไม่ปลอมเสียงท่าน", d: "ไม่โคลนเสียง ไม่ให้ AI พูดแทน" },
              ].map(({ I, t, d }) => (
                <li key={t}>
                  <span className="elev-2 grid h-13 w-13 place-items-center rounded-2xl bg-paper-50 text-gold-600">
                    <I size={25} />
                  </span>
                  <span className="mt-3 block font-serif text-xl text-earth-900">{t}</span>
                  <span className="mt-0.5 block text-earth-800">{d}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── เสียเงินไหม + คำถามที่เหลือ ── */}
      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-14 sm:px-6 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div id="pricing" className="scroll-mt-28">
          <h2 className="font-serif text-3xl text-earth-900">ใช้ฟรี</h2>
          <p className="mt-3 text-lg text-earth-700">
            อัด เรียบเรียง อ่าน ฟัง แชร์ และสั่งพิมพ์เองจากคอมได้ทั้งหมด ไม่ต้องผูกบัตร
          </p>
          <p className="mt-4 text-earth-700">
            บริการพิมพ์เป็นเล่มส่งถึงบ้านกำลังเตรียมอยู่
            {contactUrl && (
              <>
                {" "}
                <a href={contactUrl} className="font-medium text-gold-600 underline underline-offset-4">
                  สนใจทักมาคุยกันได้
                </a>
              </>
            )}
          </p>
        </div>

        <div id="faq" className="scroll-mt-28">
          <h2 className="font-serif text-3xl text-earth-900">คำถามที่พบบ่อย</h2>
          <div className="mt-4 divide-y divide-paper-300 border-y border-paper-300">
            {[
              ["แม่ใช้มือถือไม่ค่อยเป็น จะใช้ได้ไหม", "ได้ค่ะ คุณเป็นคนถือและกดปุ่ม ท่านแค่เล่าเหมือนคุยกันปกติ"],
              [
                "ท่านพูดภาษาถิ่น จะถอดเสียงถูกไหม",
                "ถูกเป็นส่วนใหญ่ แต่ยังมีคำที่ฟังพลาด คุณกดฟังเทียบแล้วแก้ได้ทุกคำก่อนเป็นหนังสือ",
              ],
              [
                "เน็ตที่บ้านไม่ค่อยดี จะหายไหม",
                "ไม่หาย เสียงข้อละ 3 นาทีใช้เน็ตราว 0.7 MB ถ้าส่งไม่ผ่านจะเก็บไว้ในเครื่องก่อน แล้วกดส่งใหม่ได้",
              ],
              [
                "เสียงของท่านถูกส่งไปที่ไหนบ้าง",
                "เก็บในคลังของคุณ และส่งให้ AI ของ Google ถอดเป็นข้อความเท่านั้น รายละเอียดอยู่ในนโยบายความเป็นส่วนตัว",
              ],
              [
                "ถ้าท่านเล่าเรื่องที่ไม่อยากให้ใครรู้",
                "กดลบเรื่องนั้นได้ทันที ทั้งเสียง ข้อความ และย่อหน้าในหนังสือจะหายไปพร้อมกัน",
              ],
            ].map(([q, a]) => (
              <details key={q} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-medium text-earth-900 [&::-webkit-details-marker]:hidden">
                  {q}
                  <Plus size={20} className="shrink-0 text-gold-600 transition group-open:rotate-45" />
                </summary>
                <p className="pb-5 text-earth-700">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── ชวนเริ่มด้วยคำถามจริงหนึ่งข้อ ── */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="honey-panel grid items-center gap-8 rounded-[2.25rem] px-5 py-10 sm:px-10 sm:py-14 lg:grid-cols-2 lg:gap-14 lg:px-14">
          <div className="max-lg:text-center">
            <h2 className={H2}>
              <span className="block">เย็นนี้ลองถามท่าน</span>
              <span className="block font-book">สักข้อหนึ่ง</span>
            </h2>
            <p className="mt-3 text-lg text-earth-900">เลือกข้อที่ชอบ แล้วกดถามได้เลย</p>
          </div>
          <QuestionPicker items={sample} />
        </div>
      </section>

      <footer className="px-5 pt-4 pb-10 text-center sm:px-6">
        <SiteFooterLinks className="mt-6" contactUrl={contactUrl} />
        <p className="mt-2 text-sm text-earth-700">เล่าไว้ · ทีม STAR PLATINUM · ภาพถ่ายประกอบจาก Unsplash</p>
      </footer>

      {/* มือถือ: ปุ่มเริ่มอยู่กับนิ้วโป้งเสมอ (แถบบนซ่อนตอนเลื่อนลง) */}
      <div
        className="no-print sticky bottom-0 z-40 border-t border-paper-300 bg-paper-50/95 px-4 pt-3 backdrop-blur-xl md:hidden"
        style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      >
        <Link href="/interview/new" className="btn-warm flex min-h-12 items-center justify-center gap-2 rounded-2xl font-medium">
          <Mic size={18} /> เริ่มเก็บเรื่อง
        </Link>
      </div>
      </div>
    </main>
  );
}
