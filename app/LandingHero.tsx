import Link from "next/link";
import { BookOpen, Check, Mic, Pause, Play } from "lucide-react";
import { PhoneFrame } from "@/components/AppMockups";
import TopicIcon from "@/components/TopicIcon";
import { DEMO_BOOK } from "@/lib/chrome";

/**
 * จอแรก — บอกให้รู้ใน 3 วินาทีว่าได้อะไร: เสียงที่เล่า (มือถือ) กลายเป็นหนังสือที่กดฟังได้ (การ์ดขวา)
 * ทุกการ์ดเป็น HTML จริง ลอกจากหน้าในแอป คมทุกจอ และเป็นภาพประกอบ จึงซ่อนจาก screen reader ทั้งชุด
 */
export default function LandingHero() {
  return (
    <section className="-mt-22 p-2 sm:p-3">
      <div className="hero-panel relative overflow-hidden px-4 pt-28 text-center sm:px-6 lg:pt-34">
        <Scenery />

        <div className="relative z-10">
          <p className="inline-flex items-center gap-2.5 rounded-full border border-paper-300 bg-paper-50/90 py-1.5 pr-4 pl-2.5 text-sm text-earth-800">
            <TopicIcon id="elder" size={30} />
            สำหรับลูกหลานที่อยากฟังเรื่องของท่าน
          </p>
          <h1 className="mt-5 font-serif text-[2.05rem] leading-[1.3] text-earth-900 sm:text-6xl sm:leading-[1.25] lg:text-[4.1rem]">
            <span className="block">เปลี่ยนเรื่องเล่าของท่าน</span>
            <span className="block">
              เป็นหนังสือที่
              <span className="font-book text-[#a8690f] max-sm:block">กดฟังเสียงได้</span>
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[17px] leading-relaxed text-earth-800 sm:text-xl">
            <span className="inline-block">อ่านคำถามให้พ่อแม่ปู่ย่าตายายฟัง แล้วกดอัด</span>{" "}
            <span className="inline-block">ที่เหลือเราถอดเสียงและเรียบเรียงให้</span>
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/interview/new"
              className="btn-warm inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-7 text-lg font-medium transition max-sm:w-full"
            >
              <Mic size={20} /> เริ่มเก็บเรื่อง ฟรี
            </Link>
            <Link
              href={DEMO_BOOK}
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-paper-300 bg-paper-50/90 px-7 text-lg text-earth-900 transition hover:border-gold-400 max-sm:w-full"
            >
              <BookOpen size={19} /> เปิดหนังสือตัวอย่าง
            </Link>
          </div>
        </div>

        {/* ── มือถือตรงกลาง การ์ดลอยรอบ ── */}
        <div aria-hidden className="relative mx-auto mt-8 h-[30.5rem] max-w-[62rem] text-left sm:mt-14 sm:h-[27rem]">
          <Phone />

          {/* ซ้ายบน: ภาพครอบครัว */}
          <div className="floaty absolute top-6 left-0 hidden md:block lg:left-6">
            <div className="elev-3 -rotate-6 rounded-3xl bg-paper-50 p-2.5 pb-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/img/grandma-boy.jpg" alt="" width={1000} height={1775} className="h-44 w-52 rounded-2xl object-cover object-[60%_17%]" />
              <p className="mt-2 px-1 text-sm font-medium text-earth-900">บ่ายวันอาทิตย์ที่บ้านยาย</p>
            </div>
          </div>

          {/* ซ้ายล่าง: คำถาม */}
          <div className="floaty absolute hidden [animation-delay:-3s] lg:top-68 lg:left-28 lg:block">
            <div className="elev-3 w-60 rotate-3 rounded-2xl bg-paper-50 p-3.5">
              <p className="text-[13px] text-earth-700">อ่านให้ท่านฟัง</p>
              <p className="mt-0.5 font-serif text-lg leading-snug text-earth-900">งานแรกในชีวิตคืองานอะไรคะ</p>
            </div>
          </div>

          {/* ขวาบน: หนังสือที่กดฟังได้ */}
          <div className="floaty absolute top-0 -right-1 [animation-delay:-5s] sm:top-4 md:right-0 lg:right-4">
            <div className="elev-3 w-44 rotate-6 rounded-2xl bg-[#fffaf0] p-3.5 sm:w-68 sm:p-5">
              <p className="font-book text-[15px] font-semibold text-earth-900 sm:text-lg">ขนมกล้วยของแม่</p>
              <p className="mt-1 font-book text-[13px] leading-relaxed text-earth-800 max-sm:line-clamp-2 sm:text-[15px]">
                <span className="inline-block">ยายตื่นตีห้าทุกวัน</span> <span className="inline-block">ไปช่วยแม่หาบขนมไปขาย</span>
              </p>
              <p className="mt-2.5 flex items-center gap-2 rounded-full bg-gold-200 py-1 pr-3 pl-1 text-[13px] font-medium text-earth-900">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold-500 text-paper-50">
                  <Play size={11} fill="currentColor" />
                </span>
                ฟังเสียงยาย
              </p>
            </div>
          </div>

          {/* ขวาล่าง: ตรวจแล้ว */}
          <div className="floaty absolute top-72 right-14 hidden [animation-delay:-1.5s] lg:right-24 lg:block">
            <div className="elev-3 flex w-60 -rotate-3 items-center gap-3 rounded-2xl bg-paper-50 p-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-(--mint) text-verified-600">
                <Check size={20} />
              </span>
              <span className="text-[15px] leading-snug text-earth-900">ทุกย่อหน้าตรงกับที่ท่านพูดจริง</span>
            </div>
          </div>

          <Sticker id="recipe" className="top-52 left-[27%] -rotate-12 bg-(--peach) max-lg:hidden" />
          <Sticker id="olddays" className="top-6 left-3 rotate-12 bg-(--sky) [animation-delay:-4s] sm:max-lg:hidden lg:top-0 lg:left-[29%]" />
          <Sticker id="childhood" className="top-54 right-[25%] rotate-12 bg-paper-50 [animation-delay:-2s] max-lg:hidden" />
        </div>
      </div>
    </section>
  );
}

function Sticker({ id, className }: { id: string; className: string }) {
  return (
    <span className={`floaty elev-2 absolute grid h-17 w-17 place-items-center rounded-3xl ${className}`}>
      <TopicIcon id={id} size={46} />
    </span>
  );
}

/** จอตอนท่านกำลังเล่า — คำที่พูดค่อย ๆ ขึ้นตามเสียง เห็นแล้วเข้าใจเองว่าแอปทำอะไร */
function Phone() {
  return (
    <div className="absolute top-29 left-1/2 w-[15.5rem] -translate-x-1/2 sm:top-0 sm:w-[18.5rem]">
      <PhoneFrame className="h-[24rem] bg-gradient-to-b from-paper-50 to-[#fdf0d0] px-5 pt-9 text-center sm:h-[28rem]">
        <span className="relative mx-auto block h-22 w-22 sm:h-26 sm:w-26">
          <span className="ring-out absolute inset-0 rounded-full bg-gold-300" />
          <span className="ring-out absolute inset-0 rounded-full bg-gold-300 [animation-delay:-1.5s]" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/img/grandma-smile.jpg"
            alt=""
            width={208}
            height={208}
            className="relative h-full w-full rounded-full border-4 border-paper-50 object-cover object-[50%_30%]"
          />
        </span>
        <p className="mt-3 font-serif text-[1.3rem] leading-snug text-earth-900">ยายสมจิตกำลังเล่า</p>
        <div className="mt-3 flex h-14 items-center justify-center gap-[5px]">
          {[22, 34, 50, 28, 56, 40, 26, 52, 36, 56, 30, 46, 22, 38, 18].map((h, i) => (
            <span
              key={i}
              className="wave-bar w-[6px] rounded-full bg-gradient-to-b from-gold-300 to-gold-500"
              style={{ height: h, animationDelay: `${-((i * 7) % 13) / 10}s` }}
            />
          ))}
        </div>
        <p className="mt-3 text-[15px] leading-relaxed font-medium text-earth-900">
          {["ยายตื่นตีห้า", "ทุกวัน", "", "ไปช่วยแม่", "หาบขนม", "ไปขาย"].map((w, i) =>
            w ? (
              <span key={i} className="said" style={{ animationDelay: `${i * 0.7}s` }}>
                {w}
              </span>
            ) : (
              <br key={i} />
            ),
          )}
        </p>
        <span className="btn-warm mx-auto mt-3 grid h-14 w-14 place-items-center rounded-full sm:mt-4 sm:h-16 sm:w-16">
          <Pause size={26} fill="currentColor" />
        </span>
      </PhoneFrame>
    </div>
  );
}

/** ฉากบ้านริมคลองยามเช้า วาดด้วยเส้นชุดเดียวกับไอคอน — ดวงอาทิตย์อยู่หลังมือถือ เรือกับเมฆขยับช้า ๆ */
function Scenery() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -bottom-2 left-1/2 h-[25rem] w-[25rem] -translate-x-1/2 sm:bottom-0 sm:h-[31.5rem] sm:w-[31.5rem]">
        <svg viewBox="0 0 200 200" className="sun-rays h-full w-full">
          <circle cx="100" cy="100" r="86" fill="none" stroke="#f3c45f" strokeWidth="13" strokeDasharray="3.5 19" opacity=".55" />
        </svg>
        <div className="absolute inset-[13%] rounded-full bg-gradient-to-b from-[#ffe08a] to-[#fbb97f]" />
      </div>

      <Cloud className="top-32 left-[5%] w-40 max-lg:hidden" />
      <Cloud className="top-52 right-[6%] w-36 [animation-delay:-9s] max-lg:hidden" />

      <svg viewBox="0 0 1240 300" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-64 w-full sm:h-80">
        <path d="M0 150C120 70 240 90 350 140S560 190 700 130s260-70 360-20 130 40 180 20v170H0Z" fill="#fbd3a4" />
        <path d="M0 190c140-60 280-30 420 0s300 10 420-20 280-30 400 10v120H0Z" fill="#c9e3c4" />
        <path d="M0 226c200-26 420-10 620-6s420-20 620 0v80H0Z" fill="#a9d2b0" />
        <path d="M0 244c200-12 420 0 620 0s420-10 620 0v56H0Z" fill="#bcdcec" />

        <g fill="none" stroke="#4a3522" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          {/* มะพร้าวสองต้น */}
          <path d="M62 236c4-50 0-90 16-128M112 238c0-36 4-60-4-88" stroke="#a5713c" strokeWidth="7" />
          <g fill="#7dbb8d">
            <path d="M78 108c-22-16-44-8-52 12 18-8 34-8 52-12ZM78 108c-8-26-30-34-46-26 20 4 30 12 46 26ZM78 108c6-26 28-32 44-24-20 4-28 10-44 24ZM78 108c22-12 42-2 48 18-16-10-30-14-48-18Z" />
            <path d="M108 150c-16-12-32-6-38 8 14-6 24-6 38-8ZM108 150c0-18 14-26 30-22-14 4-20 10-30 22ZM108 150c16-6 30 0 34 14-12-6-20-10-34-14Z" />
          </g>
          {/* บ้านใต้ถุนสูง */}
          <g transform="translate(-26 0)">
          <path d="M1050 200v44M1086 200v44M1130 200v44M1166 200v44" stroke="#a5713c" strokeWidth="6" />
          <path d="M1040 152h136v50h-136Z" fill="#fff1d2" />
          <path d="M1022 156c30-14 42-34 50-62h72c8 28 20 48 50 62Z" fill="#ef9d74" />
          <path d="M1062 168h26v22h-26ZM1108 164h24v38h-24Z" fill="#f0c360" />
          <path d="M1075 168v22M1108 202l-16 42M1124 202l-16 42M1103 216h16M1098 230h16" />
          </g>
        </g>

        {/* เรือพาย */}
        <g className="floaty">
          <g transform="translate(608 14)" fill="none" stroke="#4a3522" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M226 254c40 12 96 12 140-2-10 22-26 28-46 28h-48c-22 0-36-8-46-26Z" fill="#ef9d74" />
            <path d="M282 260c-4-16 2-26 12-26s16 10 12 26" fill="#f0c360" />
            <circle cx="294" cy="224" r="8" fill="#ffd9bd" />
            <path d="M278 220h32l-16-14Z" fill="#fff1d2" />
            <path d="m306 240 34 44" />
          </g>
        </g>
        <g className="ripple" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8">
          <path d="M40 272c10-6 20-6 30 0s20 6 30 0M420 266c10-6 20-6 30 0s20 6 30 0M820 276c10-6 20-6 30 0s20 6 30 0M980 262c10-6 20-6 30 0s20 6 30 0M1140 280c10-6 20-6 30 0s20 6 30 0" />
        </g>
      </svg>
    </div>
  );
}

function Cloud({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 120 50" className={`drift absolute ${className}`}>
      <path d="M20 44c-18 0-18-22-2-22 2-18 28-22 36-8 14-8 30 0 30 12 20-2 22 18 6 18Z" fill="#fff" opacity=".9" />
    </svg>
  );
}
