import Link from "next/link";
import { ArrowRight, EyeOff, MessageCircleHeart, Mic, MicOff, Plus, Trash2, TriangleAlert } from "lucide-react";
import SiteFooter from "@/components/SiteFooter";
import { DEMO_BOOK } from "@/lib/chrome";
import type { Topic } from "@/lib/types";
import LandingHero from "./LandingHero";
import { Compare, QuestionPicker, StepTour } from "./LandingParts";

const H2 = "font-serif text-[1.8rem] leading-[1.35] text-earth-900 sm:text-[2.4rem] sm:leading-[1.3]";
const H3 = "font-serif text-2xl leading-snug text-earth-900 sm:text-[1.75rem]";
const LEAD = "mt-2 max-w-2xl text-lg text-earth-700";
const TILE = "flex min-w-0 flex-col overflow-hidden rounded-3xl border border-paper-300 bg-paper-50 p-6 sm:p-7 lg:min-h-[21rem]";

const CARDS = [
  ["work", "floating-market", "คุณยายสวมงอบพายเรือขายผักในตลาดน้ำ", "50% 30%", "ท่านผ่านอะไรมาบ้างกว่าจะถึงวันนี้"],
  ["recipe", "cooking", "คุณยายนั่งเด็ดผักหน้าบ้าน", "50% 30%", "สูตรประจำบ้านที่ไม่เคยจดไว้"],
  ["parenting", "grandpa-boy", "คุณตาอุ้มหลานชาย", "60% 20%", "ให้ลูกได้ยินจากปากปู่ย่าตายาย"],
  ["festival", "krathong", "หญิงสาวกำลังลอยกระทงริมน้ำ", "60% 50%", "งานบุญและเทศกาลสมัยท่านยังเด็ก"],
  ["olddays", "old-town", "ตึกแถวเก่าริมถนนในเมืองไทย", "50% 50%", "บ้านเมืองที่เปลี่ยนไปในความทรงจำ"],
] as const;

/** ภาพในจอแรก คู่กับหัวข้อที่จะดึงคำถามมาโชว์ */
const HERO: [string, string, [number, number], string][] = [
  ["childhood", "granddaughter", [0.6, 0.2], "หลานสาวนั่งซบคุณยายบนโซฟาที่บ้าน ยิ้มให้กล้องทั้งคู่"],
  ["work", "floating-market", [0.5, 0.33], "คุณยายสวมงอบพายเรือขายผักในตลาดน้ำ"],
  ["parenting", "grandpa-baby", [0.5, 0.25], "คุณปู่อุ้มหลานหัวเราะอยู่ในสวน"],
  ["festival", "krathong", [0.5, 0.5], "หญิงสาวกำลังลอยกระทงริมน้ำ"],
  ["olddays", "photo-album", [0.5, 0.5], "มือของผู้สูงอายุถืออัลบั้มภาพเก่า"],
];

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

  const photos = HERO.flatMap(([id, img, pos, alt]) => {
    const t = topics.find((x) => x.id === id);
    const q = t?.questions.find((x) => !x.sensitive);
    return t && q ? [{ img, pos, alt, topicId: t.id, topic: t.title, text: q.text }] : [];
  });

  return (
    <main className="landing">
      <LandingHero photos={photos} />

      {/* ครอบตั้งแต่ใต้จอแรกลงไป แถบปุ่มล่าง (sticky) จึงไม่ซ้ำกับปุ่มใหญ่บนจอแรก */}
      <div>
      {/* ── ตัวเลขจริงจากในแอป (ไม่ใช่จำนวนผู้ใช้ ซึ่งยังไม่มี) ── */}
      <section aria-label="สรุปสั้น ๆ" className="mx-auto max-w-6xl px-4 sm:px-6">
        <dl className="grid grid-cols-2 border-b border-paper-300 lg:grid-cols-4">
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
        <h2 className={H2}>
          <span className="inline-block">จากคำถามแรก</span> <span className="inline-block">ถึงหนังสือหนึ่งเล่ม</span>
        </h2>
        <p className={LEAD}>มีสี่ขั้นตอน พักเมื่อไรก็ได้ ระบบจำไว้ให้</p>
        <StepTour />
      </section>

      {/* ── ต่างตรงไหน ── */}
      <section id="proof" className="mt-16 scroll-mt-16 bg-paper-200 py-16 sm:mt-24 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid items-center gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:gap-14">
            <div>
              <h2 className={H2}>ไฟล์เสียงเก็บไว้ หนังสือเปิดอ่านได้</h2>
              <p className={LEAD}>อ่านถึงย่อหน้าไหน กดฟังเสียงท่านตรงนั้นได้เลย ไม่ต้องไล่หาในไฟล์ยาวเป็นชั่วโมง</p>
              <Link
                href={DEMO_BOOK}
                className="mt-3 inline-flex min-h-12 w-fit items-center gap-2 font-medium text-gold-600 underline-offset-6 hover:underline"
              >
                เปิดเล่มตัวอย่าง <ArrowRight size={18} />
              </Link>
            </div>
            <Compare />
          </div>

          <div className="mt-6 grid gap-4 lg:mt-10 lg:grid-cols-3 lg:gap-5">
            <div className={TILE}>
              <h3 className={H3}>ตรวจกับเสียงจริง</h3>
              <p className="mt-2 text-lg text-earth-700">ถ้า AI เขียนเกินจากที่ท่านเล่า ระบบจะขึ้นสีเตือนให้คุณแก้หรือลบ</p>
              <p aria-hidden className="mt-auto pt-6 font-book text-lg leading-loose text-earth-900">
                ยายตื่นตีห้าไปช่วยแม่หาบขนม และ
                <mark className="mark-sweep px-1 text-warn-900">รักช่วงเวลานั้นที่สุด</mark>
                <span className="mt-1.5 flex items-center gap-2 font-sans text-base text-warn-900">
                  <TriangleAlert size={18} className="shrink-0" /> ไม่มีคำนี้ในเสียงท่าน
                </span>
              </p>
            </div>

            <div className={TILE}>
              <h3 className={H3}>มีคำถามต่อให้ทันที</h3>
              <p className="mt-2 text-lg text-earth-700">ท่านเล่าจบ ระบบเสนอคำถามต่อจากเรื่องที่เพิ่งเล่า</p>
              <div aria-hidden className="mt-auto space-y-3 pt-6 text-[1.05rem] text-earth-900">
                <p className="chat-in w-fit rounded-2xl rounded-bl-md bg-paper-200 px-4 py-2.5">ตอนเด็กยายหาบขนมกล้วยไปขาย</p>
                <p className="chat-in chat-late ml-auto w-fit rounded-2xl rounded-br-md bg-gold-200 px-4 py-2.5">ขนมกล้วยสูตรนั้นทำยังไงคะ</p>
              </div>
            </div>

            <div className="relative flex min-h-[21rem] min-w-0 flex-col justify-end overflow-hidden rounded-3xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/img/family-meal.webp"
                alt="ครอบครัวช่วยกันจัดอาหารบนโต๊ะกลม"
                width={1200}
                height={800}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover object-[60%_70%]"
              />
              <div className="relative bg-gradient-to-t from-black/85 via-black/60 to-transparent p-6 pt-24 text-white sm:p-7 sm:pt-24">
                <h3 className="font-serif text-2xl leading-snug">ส่งต่อได้ทั้งบ้าน</h3>
                <p className="mt-2 text-lg text-white/90">ส่งลิงก์ในกลุ่ม LINE เปิดได้โดยไม่ต้องโหลดแอป</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── เหมาะกับบ้านเราไหม ── จอใหญ่: ชี้แผ่นไหนแผ่นนั้นกางออก · จอเล็ก: ปัดดูทีละแผ่น */}
      <section className="mx-auto max-w-6xl pt-16 sm:px-6 sm:pt-24">
        <h2 className={`${H2} max-sm:px-4`}>อยากฟังเรื่องไหนก่อน</h2>
        <p className={`${LEAD} max-sm:px-4`}>แตะเรื่องที่สนใจ มีคำถามเตรียมไว้ให้แล้ว</p>
        <ul className="fan mt-8 flex gap-3 max-lg:snap-x max-lg:overflow-x-auto max-lg:pb-3 max-sm:px-4 sm:mt-10 lg:h-[30rem]">
          {CARDS.map(([id, img, alt, pos, why]) => {
            const t = topics.find((x) => x.id === id);
            return (
              <li key={id} className="max-lg:w-[72%] max-lg:shrink-0 max-lg:snap-center max-lg:sm:w-[40%]">
                <Link
                  href={t ? `/interview/new?topic=${t.id}` : "/interview/new"}
                  className="relative flex h-full flex-col justify-end overflow-hidden rounded-3xl max-lg:aspect-[4/5]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/img/${img}.webp`}
                    alt={alt}
                    width={900}
                    height={1200}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover"
                    style={{ objectPosition: pos }}
                  />
                  <span className="relative block bg-gradient-to-t from-black/85 via-black/50 to-transparent p-5 pt-24 text-white">
                    <span className="block font-serif text-xl leading-snug">{t?.title ?? "เริ่มเก็บเรื่อง"}</span>
                    <span className="fan-more mt-1 block text-white/90">{why}</span>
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
            className="blinds-view h-72 w-full object-cover object-[50%_22%] sm:h-96 lg:h-full"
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
