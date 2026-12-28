import Link from "next/link";
import { ArrowRight, Check, EyeOff, MessageCircleHeart, Mic, MicOff, Plus, Trash2, TriangleAlert } from "lucide-react";
import SiteFooter from "@/components/SiteFooter";
import { DEMO_BOOK } from "@/lib/chrome";
import type { Topic } from "@/lib/types";
import LandingHero from "./LandingHero";
import { QuestionPicker, StepTour } from "./LandingParts";

const H2 = "font-serif text-[1.8rem] leading-[1.35] text-earth-900 sm:text-[2.4rem] sm:leading-[1.3]";
const H3 = "font-serif text-2xl leading-snug text-earth-900 sm:text-[1.75rem]";
const LEAD = "mt-2 max-w-2xl text-lg text-earth-700";
const TILE = "flex min-w-0 flex-col overflow-hidden rounded-3xl p-6 sm:p-8 lg:min-h-[20rem]";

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
      <section aria-label="สรุปสั้น ๆ" className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 lg:pt-24">
        <dl className="grid grid-cols-2 border-y border-paper-300 lg:grid-cols-4">
          {[
            [`${total} คำถาม`, "เตรียมไว้ให้พร้อมอ่าน"],
            [`${topics.length} หัวข้อ`, "ตั้งแต่วัยเด็กถึงวันนี้"],
            ["1–3 นาที", "ต่อหนึ่งเรื่องเล่า"],
            ["ใช้ฟรี", "ทุกฟีเจอร์ในเว็บ"],
          ].map(([n, label], i) => (
            <div
              key={label}
              className={`flex flex-col-reverse justify-end border-paper-300 py-6 lg:px-8 ${i % 2 ? "border-l pl-5" : ""} ${i > 1 ? "max-lg:border-t" : ""} ${i === 2 ? "lg:border-l" : ""}`}
            >
              <dt className="mt-1 text-earth-700">{label}</dt>
              <dd className="font-serif text-[1.6rem] leading-tight whitespace-nowrap text-earth-900 sm:text-[2rem]">{n}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── ทำยังไง ── */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-16 sm:px-6 sm:pt-24">
        <h2 className={H2}>ใช้งานอย่างไร</h2>
        <p className={LEAD}>สี่ขั้นตอน หยุดเมื่อไรระบบจำไว้ให้ กลับมาทำต่อได้ทันที</p>
        <StepTour />
      </section>

      {/* ── ต่างตรงไหน ── */}
      <section id="proof" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-16 sm:px-6 sm:pt-24">
        <h2 className={H2}>ต่างจากอัดเสียงเก็บไว้เองอย่างไร</h2>
        <p className={LEAD}>ไฟล์เสียงมักไม่มีใครเปิดฟังซ้ำ หนังสือที่กดฟังได้เปิดอ่านกันได้ทั้งบ้าน</p>

        <div className="mt-8 grid gap-4 sm:mt-10 lg:grid-cols-5 lg:gap-5">
          <div className={`${TILE} bg-paper-200 lg:col-span-3`}>
            <h3 className={H3}>อ่านย่อหน้าไหน กดฟังตรงนั้น</h3>
            <p className="mt-2 max-w-md text-lg text-earth-700">เสียงจริงของท่านอยู่ข้างทุกย่อหน้า ไม่ต้องไล่หาในไฟล์ยาวเป็นชั่วโมง</p>
            <Link
              href={DEMO_BOOK}
              className="mt-2 inline-flex min-h-12 w-fit items-center gap-2 font-medium text-gold-600 underline-offset-6 hover:underline"
            >
              เปิดเล่มตัวอย่าง <ArrowRight size={18} />
            </Link>
            {/* ภาพจริงจากหน้าหนังสือตัวอย่าง */}
            <div className="elev-3 mx-auto mt-5 -mb-20 w-full max-w-xl overflow-hidden rounded-xl border-8 border-paper-50 sm:-mb-28">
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

          <div className={`${TILE} border border-paper-300 bg-paper-50 lg:col-span-2`}>
            <h3 className={H3}>ตรวจทานกับเสียงจริง</h3>
            <p className="mt-2 text-lg text-earth-700">ข้อความที่ AI เขียนไม่ตรงกับเสียงท่านจะมีสีเตือน ให้คุณแก้หรือลบก่อนเป็นหนังสือ</p>
            <div aria-hidden className="mt-auto space-y-3 text-[1.02rem] text-earth-900 max-lg:mt-6">
              <div className="rounded-2xl border border-paper-300 p-4">
                บ้านหลังแรกของยายอยู่ริมคลองบางปะกง
                <span className="mt-2.5 flex items-center gap-2 text-sm text-verified-600">
                  <Check size={17} className="shrink-0" /> ตรงกับเสียงท่าน
                </span>
              </div>
              <div className="rounded-2xl border border-warn-500/50 p-4 leading-loose">
                ยายตื่นตีห้าไปช่วยแม่หาบขนม และ
                <mark className="rounded bg-warn-200 px-1 text-warn-900">รักช่วงเวลานั้นที่สุด</mark>
                <span className="mt-1.5 flex items-center gap-2 text-sm text-warn-900">
                  <TriangleAlert size={17} className="shrink-0" /> ไม่มีคำนี้ในเสียงท่าน
                </span>
              </div>
            </div>
          </div>

          <div className={`${TILE} border border-paper-300 bg-paper-50 lg:col-span-2`}>
            <h3 className={H3}>มีคำถามต่อให้ทันที</h3>
            <p className="mt-2 text-lg text-earth-700">ท่านเล่าจบ ระบบเสนอคำถามต่อจากเรื่องนั้น บทสนทนาไม่สะดุด</p>
            <div aria-hidden className="mt-auto space-y-3 text-[1.02rem] text-earth-900 max-lg:mt-6">
              <p className="w-fit max-w-[88%] rounded-2xl rounded-bl-md bg-paper-200 px-4 py-2.5">ตอนเด็กยายหาบขนมกล้วยไปขาย</p>
              <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-gold-200 px-4 py-2.5">ขนมกล้วยสูตรนั้นทำยังไงคะ</p>
            </div>
          </div>

          <div className="relative flex min-h-[24rem] min-w-0 flex-col justify-end overflow-hidden rounded-3xl lg:col-span-3 lg:min-h-[22rem]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/img/family-meal.webp"
              alt="ครอบครัวช่วยกันจัดอาหารบนโต๊ะกลม"
              width={1200}
              height={800}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover object-[50%_70%]"
            />
            <div className="relative bg-gradient-to-t from-black/85 via-black/60 to-transparent p-6 pt-28 text-white sm:p-8 sm:pt-32">
              <h3 className="font-serif text-2xl leading-snug sm:text-[1.75rem]">แบ่งปันให้ทั้งครอบครัว</h3>
              <p className="mt-2 max-w-lg text-lg text-white/90">ส่งลิงก์ในกลุ่ม LINE ของบ้าน เปิดได้เลยไม่ต้องโหลดแอป และยกเลิกลิงก์ได้ทุกเมื่อ</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── เหมาะกับบ้านเราไหม ── */}
      <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24">
        <h2 className={H2}>เลือกเรื่องที่อยากเริ่มฟัง</h2>
        <p className={LEAD}>แต่ละหัวข้อมีคำถามเตรียมไว้ให้แล้ว</p>
        <ul className="mt-8 grid gap-3 sm:mt-10 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {(
            [
              ["อยากรู้ว่าท่านผ่านอะไรมา", "work", "floating-market", "คุณยายสวมงอบพายเรือขายผักในตลาดน้ำ", "50% 30%"],
              ["อยากให้ลูกได้ยินเสียงปู่ย่า", "parenting", "grandpa-boy", "คุณตาอุ้มหลานชาย", "50% 20%"],
              ["อยากมีเรื่องคุยกับท่าน", "friends", "grandpa-baby", "คุณปู่อุ้มหลานหัวเราะอยู่ในสวน", "62% 40%"],
              ["อยากเก็บสูตรของท่านไว้", "recipe", "cooking", "คุณยายนั่งเด็ดผักหน้าบ้าน", "50% 30%"],
            ] as const
          ).map(([why, id, img, alt, pos]) => {
            const t = topics.find((x) => x.id === id);
            return (
              <li key={id} className="rise">
                <Link
                  href={t ? `/interview/new?topic=${t.id}` : "/interview/new"}
                  className="group relative flex aspect-[16/11] flex-col justify-end overflow-hidden rounded-3xl sm:aspect-[4/5]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/img/${img}.webp`}
                    alt={alt}
                    width={900}
                    height={1200}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    style={{ objectPosition: pos }}
                  />
                  <span className="relative bg-gradient-to-t from-black/85 via-black/55 to-transparent p-5 pt-20 text-white">
                    <span className="block font-serif text-xl leading-snug">{t?.title ?? "เริ่มเก็บเรื่อง"}</span>
                    <span className="mt-1 block text-white/90">{why}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ── ไว้ใจได้ไหม ── */}
      <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24">
        <div className="grid overflow-hidden rounded-3xl bg-paper-200 lg:h-[34rem] lg:grid-rows-[100%] lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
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
              <span className="inline-block">ข้อมูลของครอบครัว</span> <span className="inline-block">เป็นของคุณ</span>
            </h2>
            <ul className="mt-7 grid gap-x-8 gap-y-6 sm:grid-cols-2">
              {[
                { I: MessageCircleHeart, t: "ท่านต้องอนุญาตก่อน", d: "ไม่มีคำยินยอมของท่าน ระบบไม่ให้เริ่มอัด" },
                { I: EyeOff, t: "เห็นเฉพาะคนที่คุณให้", d: "คนอื่นเปิดได้เมื่อมีลิงก์จากคุณเท่านั้น" },
                { I: Trash2, t: "ลบแล้วหายจริง", d: "ทั้งเสียง ข้อความ และย่อหน้าในหนังสือ" },
                { I: MicOff, t: "ไม่ปลอมเสียงท่าน", d: "ไม่โคลนเสียง ไม่ให้ AI พูดแทน" },
              ].map(({ I, t, d }) => (
                <li key={t}>
                  <I size={28} strokeWidth={1.75} className="text-gold-600" />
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
          <h2 className="font-serif text-3xl text-earth-900">ค่าบริการ</h2>
          <p className="mt-3 text-lg text-earth-700">
            ใช้ฟรี ทั้งอัด เรียบเรียง อ่าน ฟัง แชร์ และสั่งพิมพ์เองจากคอมพิวเตอร์ ไม่ต้องผูกบัตร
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
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
        <div className="relative grid items-center gap-8 overflow-hidden rounded-3xl px-5 py-10 sm:px-10 sm:py-14 lg:grid-cols-2 lg:gap-14 lg:px-14">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/img/old-photos.webp"
            alt=""
            width={1500}
            height={1000}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div aria-hidden className="absolute inset-0 bg-[#211a12]/65" />
          <div className="relative text-white">
            <h2 className="font-serif text-[1.8rem] leading-[1.35] sm:text-[2.4rem]">เริ่มจากคำถามเดียว</h2>
            <p className="mt-3 max-w-md text-lg text-white/90">เลือกคำถามที่อยากถามท่าน แล้วเริ่มอัดได้ทันที</p>
          </div>
          <div className="relative">
            <QuestionPicker items={sample} />
          </div>
        </div>
      </section>

      <SiteFooter contactUrl={contactUrl} />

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
