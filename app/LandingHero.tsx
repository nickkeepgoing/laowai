import Link from "next/link";
import { BookOpen, Check, Mic, Pause, Play } from "lucide-react";
import { DEMO_BOOK } from "@/lib/chrome";

/**
 * จอแรก — บอกให้รู้ใน 3 วินาทีว่าได้อะไร: เสียงที่เล่า (มือถือ) กลายเป็นหนังสือที่กดฟังได้ (การ์ดขวา)
 * ทุกการ์ดเป็น HTML จริง ลอกจากหน้าในแอป คมทุกจอ และเป็นภาพประกอบ จึงซ่อนจาก screen reader ทั้งชุด
 */
export default function LandingHero() {
  return (
    <section className="-mt-22 p-2 sm:p-3">
      <div className="hero-panel relative overflow-hidden px-4 pt-28 text-center sm:px-6 lg:pt-34">
        <div className="hero-grid" aria-hidden />

        <div className="relative z-10">
          <p className="inline-flex items-center gap-2.5 rounded-full border border-paper-300 bg-paper-50/90 py-1.5 pr-4 pl-1.5 text-sm text-earth-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/grandma-smile.jpg" alt="" width={56} height={56} className="h-7 w-7 rounded-full object-cover object-[50%_35%]" />
            สำหรับลูกหลานที่อยากฟังเรื่องของท่าน
          </p>
          <h1 className="mt-5 font-serif text-[2.05rem] leading-[1.3] text-earth-900 sm:text-6xl sm:leading-[1.25] lg:text-[4.1rem]">
            <span className="block">เปลี่ยนเรื่องเล่าของท่าน</span>
            <span className="block">
              เป็นหนังสือที่
              <span className="font-book text-[#a8690f] max-sm:block">กดฟังเสียงได้</span>
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-earth-800 sm:text-xl">
            อ่านคำถามให้พ่อแม่หรือปู่ย่าตายายฟัง แล้วกดอัด{" "}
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
        <div aria-hidden className="relative mx-auto mt-8 h-[28rem] max-w-[62rem] text-left sm:mt-14 sm:h-[27rem]">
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
          <div className="floaty absolute top-[21.5rem] -left-1 [animation-delay:-3s] md:top-68 md:left-20 lg:left-28">
            <div className="elev-3 w-36 rotate-3 rounded-2xl bg-paper-50 p-3.5 sm:w-60">
              <p className="text-[13px] text-earth-700">อ่านให้ท่านฟัง</p>
              <p className="mt-0.5 font-serif text-[15px] leading-snug text-earth-900 sm:text-lg">งานแรกในชีวิตคืองานอะไรคะ</p>
            </div>
          </div>

          {/* ขวาบน: หนังสือที่กดฟังได้ */}
          <div className="floaty absolute top-0 -right-1 [animation-delay:-5s] sm:top-4 md:right-0 lg:right-4">
            <div className="elev-3 w-44 rotate-6 rounded-2xl bg-[#fffaf0] p-3.5 sm:w-68 sm:p-5">
              <p className="font-book text-[15px] font-semibold text-earth-900 sm:text-lg">ขนมกล้วยของแม่</p>
              <p className="mt-1 font-book text-[13px] leading-relaxed text-earth-800 max-sm:line-clamp-2 sm:text-[15px]">
                ยายตื่นตีห้าทุกวัน ไปช่วยแม่หาบขนมไปขาย
              </p>
              <p className="mt-2.5 flex items-center gap-2 rounded-full bg-gold-200 py-1 pr-3 pl-1 text-[13px] font-medium text-earth-900">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-earth-900 text-gold-200">
                  <Play size={11} fill="currentColor" />
                </span>
                ฟังเสียงยาย
              </p>
            </div>
          </div>

          {/* ขวาล่าง: ตรวจแล้ว */}
          <div className="floaty absolute top-72 right-14 hidden [animation-delay:-1.5s] md:block lg:right-24">
            <div className="elev-3 flex w-60 -rotate-3 items-center gap-3 rounded-2xl bg-paper-50 p-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-(--mint) text-verified-600">
                <Check size={20} />
              </span>
              <span className="text-[15px] leading-snug text-earth-900">ทุกย่อหน้าตรงกับที่ท่านพูดจริง</span>
            </div>
          </div>

          <Sticker className="top-56 left-[27%] -rotate-12 bg-(--peach) max-lg:hidden">🍲</Sticker>
          <Sticker className="top-1 left-[29%] rotate-12 bg-(--sky) [animation-delay:-4s] max-lg:hidden">🎶</Sticker>
          <Sticker className="top-60 right-[26%] rotate-12 bg-paper-50 [animation-delay:-2s] max-lg:hidden">💞</Sticker>
        </div>
      </div>
    </section>
  );
}

function Sticker({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className={`floaty elev-2 absolute grid h-14 w-14 place-items-center rounded-2xl text-[1.7rem] ${className}`}>{children}</span>
  );
}

function Phone() {
  return (
    <div className="absolute top-24 left-1/2 w-[15.5rem] -translate-x-1/2 sm:top-0 sm:w-[18.5rem]">
      <div className="elev-4 rounded-t-[2.9rem] bg-earth-900 px-2.5 pt-2.5">
        <div className="relative h-[24rem] overflow-hidden rounded-t-[2.35rem] bg-gradient-to-b from-paper-50 to-[#fdf0d0] px-5 pt-12 text-center sm:h-[28rem]">
          <span className="absolute top-3 left-1/2 h-6 w-20 -translate-x-1/2 rounded-full bg-earth-900" />
          <p className="mt-1 text-sm text-earth-700">🏡 วัยเด็ก</p>
          <p className="mt-1 font-serif text-[1.35rem] leading-snug text-earth-900">ยายสมจิตกำลังเล่า</p>
          <div className="mt-7 flex h-20 items-center justify-center gap-[5px]">
            {[22, 40, 64, 34, 76, 52, 30, 68, 44, 80, 36, 58, 26, 46, 20].map((h, i) => (
              <span
                key={i}
                className="wave-bar w-[6px] rounded-full bg-gradient-to-b from-gold-300 to-gold-500"
                style={{ height: h, animationDelay: `${-(i * 7) % 13 / 10}s` }}
              />
            ))}
          </div>
          <p className="mt-4 max-sm:hidden font-serif text-3xl text-earth-900 tabular-nums">1:24</p>
          <span className="btn-warm mx-auto mt-5 grid h-18 w-18 place-items-center rounded-full">
            <Pause size={28} fill="currentColor" />
          </span>
          <p className="mt-3 text-sm text-earth-700">กดเมื่อท่านเล่าจบ</p>
        </div>
      </div>
    </div>
  );
}
