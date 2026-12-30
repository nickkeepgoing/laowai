import { Camera, Check, ImagePlus, Pause, Pencil, Play, TriangleAlert, X } from "lucide-react";
import clsx from "clsx";
import { QRCodeSVG } from "qrcode.react";
import { mo, Phrases } from "@/components/layout";
import { SITE_URL } from "@/lib/env";

/**
 * ทำอะไรได้บ้าง — หนึ่งกรอบต่อหนึ่งความสามารถ ฝั่งหนึ่งเป็นคำกับภาพถ่าย อีกฝั่งเป็นหน้าจอจริงของแอป
 *
 * หน้าจอวาดด้วย HTML ไม่ใช่ภาพ ตัวหนังสือจึงใหญ่เท่าตัวหนังสือของหน้าเว็บ
 * แก้หน้าตาในแอปเมื่อไร ต้องแก้ตรงนี้ให้ตรงกันด้วย
 */
export default function LandingSteps() {
  return (
    <div className="mt-10 space-y-5 sm:mt-14 sm:space-y-7">
      {ROWS.map(({ img, alt, pos, title, text, Screen }, i) => (
        <article key={img} data-mo="" className={clsx("grid overflow-hidden rounded-3xl border border-paper-300 bg-paper-50", i % 2 ? "lg:grid-cols-[1.1fr_0.9fr]" : "lg:grid-cols-[0.9fr_1.1fr]")}>
          <div className={clsx("flex flex-col", i % 2 === 1 && "lg:order-2")}>
            <div className="p-6 sm:p-9">
              <h3 className="mo-up font-serif text-[1.7rem] leading-tight text-earth-900 sm:text-[2.1rem]" style={mo(0, 0.1)}>
                <Phrases>{title}</Phrases>
              </h3>
              <p className="mo-up mt-3 text-lg leading-relaxed text-earth-800 lg:text-xl lg:leading-relaxed" style={mo(0, 0.2)}>
                <Phrases>{text}</Phrases>
              </p>
            </div>
            {/* บนจอใหญ่ภาพเติมที่ว่างที่เหลือ ความสูงของกรอบมาจากหน้าจอแอป ไม่ใช่จากสัดส่วนภาพ */}
            <span className="relative block flex-1 overflow-hidden lg:min-h-80">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/img/${img}`} alt={alt} loading="lazy" className="mo-zoom h-48 w-full object-cover sm:h-64 lg:absolute lg:inset-0 lg:h-full" style={{ objectPosition: pos }} />
            </span>
          </div>
          <div aria-hidden data-mo="" className="grid place-items-center bg-paper-200 p-4 sm:p-9 lg:py-12">
            <div style={mo(0, 0.25)} className="mo-up elev-2 w-full max-w-[29rem] rounded-3xl border border-paper-300 bg-paper-50 p-5 text-lg leading-relaxed text-earth-900 sm:p-7">
              <Screen />
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

function Consent() {
  return (
    <>
      <p className="border-b border-paper-300 pb-4 font-serif text-xl">หนังสือยินยอมให้บันทึกเรื่องเล่า</p>
      <ol className="mt-4 space-y-2 text-[17px] text-earth-800">
        <li>1. เก็บอะไรบ้าง และเก็บไว้ที่ไหน</li>
        <li>2. ใครเปิดฟังและอ่านได้</li>
        <li>3. ขอดู ขอลบ หรือถอนได้ทุกเมื่อ</li>
      </ol>
      <p className="mo-fade mt-5 flex items-center gap-3 rounded-2xl border border-gold-500 bg-gold-200/60 px-4 py-3 font-medium" style={mo(0, 0.9)}>
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-gold-600 text-white">
          <Check size={18} strokeWidth={3} className="mo-draw" />
        </span>
        อ่านครบแล้ว และยินยอม
      </p>
      <div className="mt-3 rounded-2xl border-2 border-dashed border-paper-400 px-6 pt-3 pb-3">
        {/* pathLength ให้เส้นยาวเท่าไรก็วาดด้วยแอนิเมชันชุดเดียวกับเครื่องหมายถูก */}
        <svg viewBox="0 0 260 70" className="mo-draw h-20 w-full" fill="none" stroke="#2b2118" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path
            pathLength={26}
            style={{ "--d": "1.5s", animationDuration: "1.9s" } as React.CSSProperties}
            d="M28 48c8-26 20-38 24-28s-14 34-6 34 16-24 22-24-6 22 2 22 14-20 20-20-4 18 4 18 10-34 18-40 8 12-2 24-12 20-2 18 16-14 22-16-2 14 6 14 14-14 20-14 0 12 8 12 18-10 38-14"
          />
        </svg>
        <p className="border-t border-paper-400 pt-2 text-center text-base text-earth-700">ลายเซ็นของคุณยาย</p>
      </div>
      <p className="mt-3 flex items-center justify-center gap-2 text-base text-earth-700">
        <Camera size={19} /> หรือถ่ายรูปใบที่เซ็นแล้ว
      </p>
    </>
  );
}

const WAVE = [8, 14, 30, 52, 38, 66, 84, 58, 40, 72, 92, 60, 34, 20, 46, 70, 54, 80, 62, 36, 24, 48, 76, 44, 28, 56, 34, 18, 10];

function Recorder() {
  return (
    <div className="text-center">
      <p className="font-serif text-[1.45rem] leading-snug">
        <Phrases>ตื่นเช้ามา ยายทำอะไรเป็นอย่างแรก</Phrases>
      </p>
      <div className="mt-5 flex h-24 items-center justify-between">
        {WAVE.map((h, i) => (
          <span key={i} className="mo-bar w-1.5 rounded-full bg-gold-500" style={{ height: h, "--gap": "0.06s", ...mo(i, 0.7) } as React.CSSProperties} />
        ))}
      </div>
      <p className="mt-3 font-serif text-[2.1rem] leading-tight tabular-nums">0:48</p>
      <div className="mt-4 flex items-start justify-center gap-6 text-base text-earth-700">
        <span className="mt-3.5 space-y-1.5">
          <span className="mx-auto grid h-13 w-13 place-items-center rounded-full border border-paper-400">
            <Pause size={21} />
          </span>
          <span className="block">พัก</span>
        </span>
        <span className="space-y-1.5 font-semibold text-earth-900">
          <span className="btn-warm mx-auto grid h-20 w-20 place-items-center rounded-full ring-2 ring-gold-500 ring-offset-4 ring-offset-paper-50">
            <span className="h-6 w-6 rounded-[5px] bg-earth-900" />
          </span>
          <span className="block pt-1.5">เล่าจบแล้ว</span>
        </span>
        <span className="mt-3.5 space-y-1.5">
          <span className="mx-auto grid h-13 w-13 place-items-center rounded-full border border-paper-400">
            <X size={21} />
          </span>
          <span className="block">ยกเลิก</span>
        </span>
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-2.5 border-t border-paper-300 pt-5 text-[17px]">
        <span className="mo-fade rounded-full border border-paper-400 px-4 py-1.5 text-earth-700" style={mo(0, 1.9)}>
          ครั้งที่ 1 · 0:31
        </span>
        <span className="mo-pop flex items-center gap-2 rounded-full border border-gold-500 bg-gold-200 px-4 py-1.5 font-medium" style={mo(0, 2.3)}>
          <Check size={18} /> ครั้งที่ 2 · 0:48
        </span>
      </div>
    </div>
  );
}

function Review() {
  return (
    <div className="font-book text-[1.2rem] leading-loose">
      <div className="mo-fade rounded-2xl border border-gold-500 bg-gold-200/40 p-4" style={mo(0, 0.8)}>
        <p>บ้านหลังแรกของยายอยู่ริมคลอง เป็นเรือนไม้ใต้ถุนสูง</p>
        <p className="mt-3 flex flex-wrap gap-2.5 font-sans text-[17px] leading-normal">
          <span className="btn-warm flex items-center gap-2 rounded-xl px-4 py-2 font-medium">
            <Play size={16} fill="currentColor" /> ฟัง
          </span>
          <span className="flex items-center gap-2 rounded-xl border border-paper-400 bg-paper-50 px-4 py-2">
            <Pencil size={16} /> แก้
          </span>
          <span className="flex items-center gap-2 rounded-xl border border-paper-400 bg-paper-50 px-4 py-2">
            <ImagePlus size={17} /> ใส่รูป
          </span>
        </p>
      </div>
      <p className="mt-5 px-1">
        ยายตื่นตีห้าไปช่วยแม่หาบขนม และ
        <mark className="mo-sweep rounded px-1 text-warn-900" style={mo(0, 1.5)}>
          รักช่วงเวลานั้นที่สุด
        </mark>
      </p>
      <p className="mo-fade mt-2 flex items-center gap-2 px-1 font-sans text-[17px] leading-normal text-warn-900" style={mo(0, 2.3)}>
        <TriangleAlert size={19} className="shrink-0" /> คำนี้ท่านไม่ได้พูด
      </p>
    </div>
  );
}

function Book() {
  return (
    <>
      <div className="flex items-center gap-4">
        <p className="min-w-0 flex-1 leading-snug font-semibold text-gold-600">
          <Phrases>บ้านตอนเด็กของยาย อยู่แถวไหนคะ</Phrases>
          <span className="block text-base font-normal text-earth-700">ฟังท่านเล่า 0:40</span>
        </p>
        <span className="btn-warm mo-pop grid h-14 w-14 shrink-0 place-items-center rounded-full" style={mo(0, 0.5)}>
          <Play size={21} fill="currentColor" className="ml-0.5" />
        </span>
      </div>
      <div className="mt-3 font-book text-[1.2rem] leading-[1.85]">
        {/* สีทองเดียวกับในเล่ม ไม่ใช่สีเตือนของหน้าอ่านทวน */}
        <p className="mo-sweep -mx-2 rounded-lg px-2" style={{ "--color-warn-200": "#f8e7bf", ...mo(0, 1) } as React.CSSProperties}>
          บ้านหลังแรกของยายอยู่ริมคลอง เป็นเรือนไม้ใต้ถุนสูง
        </p>
        <p className="mt-1.5">ไปโรงเรียนต้องพายเรือสามสิบนาที</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/img/floating-market.webp" alt="" loading="lazy" className="mt-3 aspect-[5/3] w-full rounded-lg object-cover object-[50%_28%]" />
      <p className="mt-2 text-base text-earth-700">เรือพายในคลอง แบบเดียวกับที่ยายนั่งไปโรงเรียน</p>
      <div className="mt-4 flex items-center gap-4 border-t border-paper-300 pt-4 text-[17px] leading-snug">
        {/* ใช้ได้จริง เปิดเรื่องแรกของเล่มตัวอย่าง */}
        <QRCodeSVG value={`${SITE_URL}/clip/demo-token-7f3a9c2e`} size={92} level="M" marginSize={0} fgColor="#1d160d" className="shrink-0" />
        <p>
          <b className="block font-semibold">เล่มที่พิมพ์ก็ฟังได้</b>
          ส่องลายข้างเรื่องด้วยกล้องมือถือ แล้วกดฟัง
        </p>
      </div>
    </>
  );
}

const ROWS = [
  {
    img: "wooden-house.webp",
    alt: "คุณยายนั่งอยู่บนพื้นเรือนไม้",
    pos: "50% 25%",
    title: "ให้ท่านอ่านและเซ็นก่อน",
    text: "ท่านรู้ว่าเสียงของท่านจะถูกเก็บอย่างไร เซ็นบนจอได้เลย ทำครั้งเดียว",
    Screen: Consent,
  },
  {
    img: "grandpa-smile.webp",
    alt: "คุณตายิ้มให้กล้อง",
    pos: "52% 30%",
    title: "กดปุ่มเดียว แล้วฟังท่านเล่า",
    text: "พักได้ อัดต่อได้ ถ้ายังไม่ถูกใจก็อัดอีกครั้ง แล้วเลือกครั้งที่ดีที่สุด",
    Screen: Recorder,
  },
  {
    img: "photo-album.webp",
    alt: "มือของผู้สูงอายุถืออัลบั้มภาพเก่า",
    pos: "45% 50%",
    title: "อ่านทวนก่อนเป็นหนังสือ",
    text: "เสียงกลายเป็นเรื่องที่อ่านได้ แตะเพื่อฟังเทียบหรือแก้ ตรงไหนท่านไม่ได้พูดจะมีสีเตือน",
    Screen: Review,
  },
  {
    img: "grandma-boy.jpg",
    alt: "คุณยายอยู่กับหลานชาย",
    pos: "50% 30%",
    title: "หนังสือที่มีทั้งรูปและเสียงของท่าน",
    text: "ใส่รูปของครอบครัวได้ เปิดอ่านบนมือถือ ส่งลิงก์ให้ทั้งบ้าน หรือพิมพ์เก็บเป็นเล่ม",
    Screen: Book,
  },
];
