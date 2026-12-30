import Link from "next/link";
import { ArrowRight, Check, EyeOff, MessageCircleQuestion, Mic, MicOff, Play, Plus, Signature, Trash2, X } from "lucide-react";
import SiteFooter from "@/components/SiteFooter";
import { DEMO_BOOK } from "@/lib/chrome";
import type { Topic } from "@/lib/types";
import LandingHero from "./LandingHero";
import { NextQuestions, QuestionPicker } from "./LandingParts";
import LandingSteps from "./LandingSteps";
import LandingMotion from "./LandingMotion";
import { mo, Phrases, WaveBars } from "@/components/layout";

/** หัวข้อของทุกส่วนหน้าตาเดียวกันหมด: แท่งเสียงทอง + ตัวใหญ่กลางหน้า เลื่อนผ่านแล้วรู้ทันทีว่าขึ้นเรื่องใหม่ */
function Head({ children, lead }: { children: React.ReactNode; lead?: string }) {
  return (
    <div data-mo="" className="text-center">
      <WaveBars className="mb-4 justify-center" />
      <h2 className="mo-up font-serif text-[2rem] leading-[1.3] text-earth-900 sm:text-[2.9rem] sm:leading-[1.25]" style={{ fontWeight: 700, ...mo(0, 0.2) }}>
        {children}
      </h2>
      {lead && (
        <p className="mo-up mx-auto mt-3 text-lg text-earth-700 sm:text-xl" style={mo(0, 0.4)}>
          <Phrases>{lead}</Phrases>
        </p>
      )}
    </div>
  );
}

const WRAP = "mx-auto max-w-6xl px-4 sm:px-6";
const PAD = "scroll-mt-16 py-14 sm:py-20";

const CARDS = [
  ["work", "floating-market", "คุณยายสวมงอบพายเรือขายผักในตลาดน้ำ", "50% 28%"],
  ["recipe", "cooking", "คุณยายนั่งเด็ดผักหน้าบ้าน", "50% 28%"],
  ["festival", "krathong", "หญิงสาวกำลังลอยกระทงริมน้ำ", "50% 50%"],
  ["friends", "grandpa-baby", "คุณปู่อุ้มหลานหัวเราะอยู่ในสวน", "50% 25%"],
] as const;

const COMPARE = [
  {
    title: "อัดเสียงเก็บไว้เอง",
    good: false,
    files: [["เสียงบันทึก 031", "48:12"], ["เสียงบันทึก 030", "1:12:40"], ["เสียงบันทึก 029", "0:07"], ["เสียงบันทึก 028", "36:55"]],
    points: ["ต้องไล่ฟังทั้งไฟล์กว่าจะเจอ", "ไม่รู้ว่าเรื่องไหนอยู่ไฟล์ไหน", "มักอยู่ในมือถือเครื่องเดียว"],
  },
  {
    title: "เก็บกับเล่าไว้",
    good: true,
    files: [["วัยเด็กริมคลอง", "2:10"], ["ขนมกล้วยของแม่", "1:48"], ["วันแรกที่เข้ากรุงเทพ", "2:36"], ["เพลงที่ร้องตอนเกี่ยวข้าว", "0:52"]],
    points: ["อ่านถึงไหน กดฟังตรงนั้น", "แยกเป็นเรื่องให้ตามหัวข้อ", "ส่งลิงก์ให้ทั้งบ้านเปิดอ่านได้"],
  },
];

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
 *   ได้อะไร → ทำอะไรได้บ้าง → จะถามอะไรดี → ต่างจากอัดเสียงไว้เองตรงไหน → ไว้ใจได้ไหม → เสียเงินไหม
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
      <LandingMotion />

      {/* ครอบตั้งแต่ใต้จอแรกลงไป แถบปุ่มล่าง (sticky) จึงไม่ซ้ำกับปุ่มใหญ่บนจอแรก */}
      <div>
      {/* ── ตัวเลขจริงจากในแอป (ไม่ใช่จำนวนผู้ใช้ ซึ่งยังไม่มี) ── */}
      <section aria-label="สรุปสั้น ๆ" className="mx-auto max-w-6xl px-4 sm:px-6">
        <dl data-mo="" className="grid grid-cols-2 border-b border-paper-300 lg:grid-cols-4">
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
              <dt className="mo-fade mt-1 text-earth-700" style={mo(i, 0.35)}>{label}</dt>
              <dd className="mo-up font-serif text-[1.6rem] leading-tight whitespace-nowrap text-earth-900 sm:text-[2rem]" style={mo(i)}>{n}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── ทำอะไรได้บ้าง ── */}
      <section id="how" className={`${WRAP} ${PAD}`}>
        <Head>
          <Phrases>จากเสียงของท่าน ถึงหนังสือ</Phrases>
        </Head>
        <LandingSteps />
      </section>

      {/* ── จะถามอะไรดี ── */}
      <section id="ask" className={`bg-paper-200 ${PAD}`}>
        <div className={WRAP}>
          <Head lead="ระบบคิดคำถามต่อจากเรื่องที่ท่านเพิ่งเล่า">ไม่ต้องคิดคำถามเอง</Head>
          <div data-mo="" className="mt-10 sm:mt-14">
            <div className="mo-up" style={mo(0, 0.4)}>
              <NextQuestions />
            </div>
          </div>
          <h3 data-mo="" className="mt-14 text-center font-serif text-[1.6rem] leading-snug text-earth-900 sm:text-[2rem]">
            <span className="mo-up block">
              <Phrases>{`หรือเริ่มจาก ${topics.length}\u00a0หัวข้อ และตั้งเรื่องเองได้`}</Phrases>
            </span>
          </h3>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
            {CARDS.map(([id, img, alt, pos], i) => {
              const t = topics.find((x) => x.id === id);
              return (
                <li key={id} data-mo="" style={mo(i)}>
                  <Link href={t ? `/interview/new?topic=${t.id}` : "/interview/new"} className="group block">
                    <span className="block overflow-hidden rounded-2xl sm:rounded-3xl">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/img/${img}.webp`}
                        alt={alt}
                        width={900}
                        height={675}
                        loading="lazy"
                        className="mo-zoom aspect-square w-full object-cover transition duration-1000 group-hover:scale-[1.03] lg:aspect-[4/5]"
                        style={{ objectPosition: pos }}
                      />
                    </span>
                    <span className="mo-up mt-3.5 block text-center font-serif text-xl leading-snug text-earth-900 underline-offset-6 group-hover:underline sm:text-2xl">
                      <Phrases>{t?.title ?? "เริ่มเก็บเรื่อง"}</Phrases>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ── ต่างตรงไหน ── */}
      <section id="proof" className={PAD}>
        <div className={WRAP}>
          <Head lead="ไฟล์เสียงมักไม่มีใครเปิดฟังซ้ำ แต่หนังสือหยิบมาอ่านกันได้ทั้งบ้าน">ต่างจากอัดเสียงไว้เองอย่างไร</Head>
          <div className="mt-10 grid gap-5 sm:mt-14 lg:grid-cols-2 lg:gap-6">
            {COMPARE.map(({ title, good, files, points }) => (
              <div key={title} data-mo="" className="grid">
                <div
                  style={mo(good ? 1 : 0)}
                  className={`mo-up flex flex-col rounded-3xl p-6 sm:p-9 ${good ? "elev-3 border-2 border-gold-500 bg-paper-50" : "border border-paper-400 bg-[#ece7df]"}`}
                >
                  <h3 className="font-serif text-[1.65rem] leading-tight text-earth-900 sm:text-[1.9rem]"><Phrases>{title}</Phrases></h3>
                  <div aria-hidden className="mt-5 flex flex-1 flex-col justify-center text-earth-900">
                    {files.map(([name, len], i) => (
                      <p key={name} style={mo(i, 0.5)} className={`mo-fade flex min-h-14 items-center gap-3 border-b py-2 text-lg ${good ? "border-paper-300 font-book text-[1.25rem] text-earth-900" : "border-paper-400 text-earth-700"}`}>
                        {good && (
                          <span className="btn-warm grid h-9 w-9 shrink-0 place-items-center rounded-full">
                            <Play size={14} fill="currentColor" className="ml-0.5" />
                          </span>
                        )}
                        <span className="flex-1">{name}</span> <span className="font-sans text-lg tabular-nums">{len}</span>
                      </p>
                    ))}
                  </div>
                  <ul className="mt-6 space-y-2.5 text-lg text-earth-900">
                    {points.map((p, i) => (
                      <li key={p} style={{ ...mo(i, good ? 1.6 : 1.1), "--gap": "0.25s" } as React.CSSProperties} className="mo-fade flex items-center gap-3">
                        {good ? (
                          <Check size={22} className="mo-draw shrink-0 text-verified-600" />
                        ) : (
                          <X size={22} className="mo-draw shrink-0 text-earth-600" />
                        )}
                        <span><Phrases>{p}</Phrases></span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-8 text-center">
            <Link
              href={DEMO_BOOK}
              className="inline-flex min-h-14 items-center gap-2 rounded-2xl border border-paper-400 bg-paper-50 px-7 text-lg text-earth-900 transition hover:border-gold-500"
            >
              เปิดหนังสือตัวอย่าง <ArrowRight size={19} />
            </Link>
          </p>
        </div>
      </section>

      {/* ── ไว้ใจได้ไหม ── */}
      <section className={`bg-paper-200 ${PAD}`}>
        <div className={WRAP}>
          <Head lead="เรื่องของท่านเป็นของบ้านคุณ เราไม่เปิดให้ใครเห็นเอง">ความเป็นส่วนตัว</Head>
          <div data-mo="" className="mt-10 grid overflow-hidden rounded-3xl bg-paper-50 sm:mt-14 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <span className="block overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/img/grandma-smile.jpg"
              alt="คุณยายยิ้มกว้าง สวมงอบสาน"
              width={1000}
              height={1500}
              loading="lazy"
              className="mo-zoom h-72 w-full object-cover object-[50%_22%] sm:h-96 lg:h-[30rem]"
            />
            </span>
            <ul data-mo="" className="grid gap-x-10 gap-y-8 p-6 sm:grid-cols-2 sm:p-10 lg:p-14">
              {[
                { I: Signature, t: "ท่านเซ็นก่อนทุกครั้ง", d: "ยังไม่เซ็นยินยอม ระบบไม่ให้อัด" },
                { I: EyeOff, t: "เห็นเฉพาะคนที่คุณให้", d: "คนอื่นเปิดได้ เมื่อมีลิงก์จากคุณ" },
                { I: Trash2, t: "ลบแล้วหายจริง", d: "ทั้งเสียง ข้อความ และในหนังสือ" },
                { I: MicOff, t: "ไม่ปลอมเสียงท่าน", d: "ไม่โคลนเสียง ไม่ให้ AI พูดแทน" },
              ].map(({ I, t, d }, i) => (
                <li key={t} style={{ ...mo(i, 0.3), "--gap": "0.22s" } as React.CSSProperties} className="mo-up grid grid-cols-[auto_1fr] gap-x-4">
                  <I size={30} strokeWidth={1.75} className="row-span-2 mt-0.5 text-gold-600" />
                  <span className="block font-serif text-[1.35rem] text-earth-900">{t}</span>
                  <span className="mt-1 block text-lg text-earth-800">
                    <Phrases>{d}</Phrases>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── เสียเงินไหม ── */}
      <section id="pricing" className={`${WRAP} ${PAD}`}>
        <Head>ค่าบริการ</Head>
        <div data-mo="" className="mx-auto mt-10 grid max-w-4xl items-center gap-8 rounded-3xl border-2 border-gold-500 bg-paper-50 p-6 sm:p-10 md:grid-cols-[0.8fr_1.2fr]">
          <div className="max-md:text-center">
            <p className="mo-pop font-serif text-[3.2rem] leading-tight text-earth-900" style={mo(0, 0.2)}>ใช้ฟรี</p>
            <p className="mt-1 text-lg text-earth-700">ไม่ต้องผูกบัตร</p>
            <Link href="/interview/new" className="btn-warm mt-5 inline-flex min-h-14 items-center gap-2 rounded-2xl px-8 text-lg font-medium">
              <Mic size={20} /> เริ่มเก็บเรื่อง
            </Link>
          </div>
          <ul className="space-y-3 text-lg text-earth-900 md:border-l md:border-paper-300 md:pl-10">
            {["อัดเสียงและถอดเป็นข้อความ", "AI ช่วยคิดคำถามถัดไป", "เรียบเรียงเป็นหนังสือ", "อ่านและกดฟังเสียงท่าน", "ส่งลิงก์ให้คนในบ้าน", "สั่งพิมพ์เองจากคอมพิวเตอร์"].map((t, i) => (
              <li key={t} style={{ ...mo(i, 0.5), "--gap": "0.25s" } as React.CSSProperties} className="mo-fade flex items-center gap-3">
                <Check size={22} className="mo-draw shrink-0 text-verified-600" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-6 text-center text-lg text-earth-700">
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
      </section>

      {/* ── คำถามที่เหลือ ── */}
      <section id="faq" className={`bg-paper-200 ${PAD}`}>
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <Head>คำถามที่พบบ่อย</Head>
          <div data-mo="" className="mt-10 divide-y divide-paper-300 rounded-3xl bg-paper-50 px-5 sm:px-8">
            {[
              ["แม่ใช้มือถือไม่ค่อยเป็น จะใช้ได้ไหม", "ได้ค่ะ คุณเป็นคนถือและกดปุ่ม ท่านแค่เล่าเหมือนคุยกันปกติ"],
              ["ท่านเซ็นไม่ถนัดทำยังไง", "ให้ท่านฟังเอกสารจนจบ แล้วถ่ายรูปท่านแทนการเซ็นได้"],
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
            ].map(([q, a], i) => (
              <details key={q} className="mo-fade group" style={mo(i, 0.2)}>
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-medium text-earth-900 [&::-webkit-details-marker]:hidden">
                  <span><Phrases>{q}</Phrases></span>
                  <Plus size={20} className="shrink-0 text-gold-600 transition group-open:rotate-45" />
                </summary>
                <p className="pb-5 text-earth-700"><Phrases>{a}</Phrases></p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-center">
            <button type="button" popoverTarget="help" className="inline-flex min-h-14 items-center gap-2.5 rounded-2xl border border-paper-400 bg-paper-50 px-7 text-lg text-earth-900 transition hover:border-gold-500">
              <MessageCircleQuestion size={21} /> ถามเรื่องอื่น
            </button>
          </p>
        </div>
      </section>

      {/* ── ชวนเริ่มด้วยคำถามจริงหนึ่งข้อ ── */}
      <section className={`${WRAP} ${PAD}`}>
        <div data-mo="" className="relative grid items-center gap-8 overflow-hidden rounded-3xl px-5 py-10 sm:px-10 sm:py-14 lg:grid-cols-2 lg:gap-14 lg:px-14">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/img/old-photos.webp"
            alt=""
            width={1500}
            height={1000}
            loading="lazy"
            className="mo-zoom absolute inset-0 h-full w-full object-cover"
          />
          <div aria-hidden className="absolute inset-0 bg-[#211a12]/65" />
          <div className="mo-up relative text-white" style={mo(0, 0.5)}>
            <h2 className="font-serif text-[2rem] leading-[1.3] sm:text-[2.9rem]" style={{ fontWeight: 700 }}>เริ่มจากคำถามเดียว</h2>
            <p className="mt-3 max-w-md text-lg text-white/90"><Phrases>เลือกคำถามที่อยากถามท่าน แล้วเริ่มอัดได้ทันที</Phrases></p>
          </div>
          <div className="mo-up relative" style={mo(0, 0.75)}>
            <QuestionPicker items={sample} />
          </div>
        </div>
      </section>

      <SiteFooter contactUrl={contactUrl} />

      {/* มือถือ: ปุ่มเริ่มอยู่กับนิ้วโป้งเสมอ (แถบบนซ่อนตอนเลื่อนลง) */}
      <div
        className="no-print sticky bottom-0 z-40 border-t border-paper-300 bg-paper-50/95 px-4 pt-3 backdrop-blur-xl max-md:flex max-md:gap-2.5 md:hidden"
        style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      >
        <Link href="/interview/new" className="btn-warm flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl font-medium">
          <Mic size={18} /> เริ่มเก็บเรื่อง
        </Link>
        <button type="button" popoverTarget="help" aria-label="ถามวิธีใช้" className="grid h-12 w-12 place-items-center rounded-2xl border border-paper-400 text-earth-900">
          <MessageCircleQuestion size={23} strokeWidth={1.9} />
        </button>
      </div>
      </div>
    </main>
  );
}
