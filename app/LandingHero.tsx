import Link from "next/link";
import { BookOpen, Check, Mic, Play } from "lucide-react";
import { DEMO_BOOK } from "@/lib/chrome";

/**
 * จอแรก — ซ้ายบอกว่าได้อะไร ขวาเป็นภาพถ่ายจริงของคนสองรุ่น
 * การ์ดบนภาพคือสิ่งที่ได้กลับไป (ย่อหน้าที่กดฟังเสียงได้) เป็นภาพประกอบ จึงซ่อนจาก screen reader
 */
export default function LandingHero() {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-3 sm:px-6 sm:pt-8 lg:grid-cols-[1fr_1.08fr] lg:gap-14 lg:pt-10">
      <div className="max-lg:text-center">
        <h1 className="font-serif text-[2.1rem] leading-[1.3] text-earth-900 sm:text-[3.2rem] sm:leading-[1.25]">
          <span className="block">เปลี่ยนเรื่องเล่าของท่าน</span>
          <span className="block">เป็นหนังสือที่</span>
          <span className="block text-gold-600">กดฟังเสียงได้</span>
        </h1>
        <p className="mt-4 text-[17px] leading-relaxed text-earth-700 sm:text-xl">
          <span className="inline-block">อ่านคำถามให้พ่อแม่ปู่ย่าตายายฟัง แล้วกดอัด</span>{" "}
          <span className="inline-block">ที่เหลือเราถอดเสียงและเรียบเรียงให้</span>
        </p>
        <div className="mt-7 flex flex-wrap gap-3 max-lg:justify-center">
          <Link
            href="/interview/new"
            className="btn-warm inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-7 text-lg font-medium transition max-sm:w-full"
          >
            <Mic size={20} /> เริ่มเก็บเรื่อง ฟรี
          </Link>
          <Link
            href={DEMO_BOOK}
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-paper-400 bg-paper-50 px-7 text-lg text-earth-900 transition hover:border-gold-400 max-sm:w-full"
          >
            <BookOpen size={20} /> เปิดหนังสือตัวอย่าง
          </Link>
        </div>
        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-earth-700 max-lg:justify-center">
          {["ท่านอนุญาตก่อนจึงอัดได้", "ลบได้ทุกเมื่อ", "ไม่ต้องผูกบัตร"].map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5">
              <Check size={17} className="text-verified-600" /> {t}
            </li>
          ))}
        </ul>
      </div>

      <div className="relative max-lg:mb-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/img/granddaughter.webp"
          alt="หลานสาวนั่งซบคุณยายบนโซฟาที่บ้าน ยิ้มให้กล้องทั้งคู่"
          width={1600}
          height={1067}
          fetchPriority="high"
          className="aspect-[4/3] w-full rounded-3xl object-cover object-[62%_30%] lg:aspect-[1/0.98]"
        />
        <div aria-hidden className="elev-3 absolute -bottom-7 left-1/2 w-[19rem] -translate-x-1/2 rounded-2xl border border-paper-300 bg-paper-50 p-4 lg:-left-8 lg:translate-x-0">
          <p className="font-book text-[15px] leading-relaxed text-earth-900">ยายตื่นตีห้าทุกวัน ไปช่วยแม่หาบขนมไปขาย</p>
          <div className="mt-3 flex items-center gap-3">
            <span className="btn-warm grid h-10 w-10 shrink-0 place-items-center rounded-full">
              <Play size={16} fill="currentColor" className="ml-0.5" />
            </span>
            <span className="flex h-8 flex-1 items-center gap-[3px]">
              {[10, 18, 26, 14, 30, 22, 12, 28, 18, 32, 14, 24, 10, 20, 28, 16, 22, 12, 18, 8].map((h, i) => (
                <span
                  key={i}
                  className={`wave-bar w-[4px] rounded-full ${i < 9 ? "bg-gold-500" : "bg-paper-400"}`}
                  style={{ height: h, animationDelay: `${-((i * 7) % 13) / 10}s` }}
                />
              ))}
            </span>
            <span className="text-sm text-earth-700 tabular-nums">0:48</span>
          </div>
        </div>
      </div>
    </section>
  );
}
