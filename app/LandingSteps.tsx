import { Check, Mic, Play, TriangleAlert } from "lucide-react";
import clsx from "clsx";
import { mo, Phrases } from "@/components/layout";

const STEPS = ["รู้จักท่าน", "ฟังท่านเล่า", "ตรวจเรื่อง", "ได้หนังสือ"];

/**
 * สี่ขั้นตอน — หนึ่งแถวต่อหนึ่งขั้น: ชื่อขั้น | ภาพถ่าย | หน้าจอแอปขนาดอ่านออก
 *
 * เคยทำเป็นภาพเดียวที่สลับตามการเลื่อน แล้ววางมือถือย่อส่วนทับบนรูป
 * เจ้าของโปรเจกต์บอกว่าตอนเปลี่ยนไม่สวย มือถือเล็กเกินไป และมองหน้าจอบนรูปไม่เห็น
 * แบบนี้ทุกอย่างอยู่กับที่ และตัวหนังสือในหน้าจอใหญ่เท่าตัวหนังสือของหน้าเว็บ
 */
export default function LandingSteps() {
  return (
    <ol className="mt-10 space-y-5 sm:mt-14 sm:space-y-6">
      {ROWS.map(({ img, alt, pos, text, Screen }, i) => (
        <li
          key={img}
          data-mo=""
          className="grid overflow-hidden rounded-3xl border border-paper-300 bg-paper-50 md:grid-cols-2 lg:min-h-[24rem] lg:grid-cols-[0.95fr_0.8fr_1.2fr]"
        >
          <div className="p-5 max-lg:grid max-lg:grid-cols-[auto_1fr] max-lg:items-center max-lg:gap-x-4 sm:p-8 md:max-lg:col-span-2 lg:self-center lg:p-10">
            <span aria-hidden className="btn-warm mo-pop grid h-12 w-12 place-items-center rounded-full font-serif text-2xl">
              {i + 1}
            </span>
            <h3 className="mo-up font-serif text-[1.65rem] leading-tight text-earth-900 sm:text-[2rem] lg:mt-4" style={mo(0, 0.1)}>
              <span className="sr-only">ขั้นที่ {i + 1} </span>
              {STEPS[i]}
            </h3>
            <p className="mo-up mt-2.5 text-lg leading-relaxed text-earth-800 max-lg:col-span-2 lg:text-xl lg:leading-relaxed" style={mo(0, 0.2)}>
              <Phrases>{text}</Phrases>
            </p>
          </div>
          <span className="block overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/img/${img}`} alt={alt} loading="lazy" className="mo-zoom h-48 w-full object-cover md:h-full md:min-h-80" style={{ objectPosition: pos }} />
          </span>
          <div aria-hidden data-mo="" className="grid place-items-center bg-paper-200 p-4 sm:p-7">
            <div style={mo(0, 0.25)} className="mo-up elev-2 w-full max-w-[27rem] rounded-2xl border border-paper-300 bg-paper-50 p-5 text-[17px] leading-relaxed text-earth-900 sm:p-6">
              <Screen />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

const LABEL = "text-base text-earth-700";

function Who() {
  return (
    <>
      <p className={LABEL}>ท่านเป็นใคร</p>
      <div className="mt-2 grid grid-cols-6 gap-1.5 text-center">
        {["ยาย", "ตา", "ย่า", "ปู่", "แม่", "พ่อ"].map((k, i) => (
          <span
            key={k}
            style={mo(0, 0.9)}
            className={clsx("rounded-full border py-1.5", !i && "mo-pop", i ? "border-paper-400 text-earth-700" : "border-gold-500 bg-gold-200 font-medium")}
          >
            {k}
          </span>
        ))}
      </div>
      <p className={`${LABEL} mt-5`}>อ่านให้ท่านฟัง</p>
      <p className="mo-fade mt-1 font-serif text-xl leading-snug" style={mo(0, 1.4)}>“ยายยินยอมให้หนูอัดไหมคะ”</p>
      <p className="mo-fade mt-4 flex items-center gap-2.5 border-t border-paper-300 pt-4 text-verified-600" style={mo(0, 2.1)}>
        <Check size={20} className="mo-draw" /> ยายตอบตกลงแล้ว
      </p>
    </>
  );
}

function Talk() {
  return (
    <>
      <p className={LABEL}>คำถาม</p>
      <p className="mt-1 font-serif text-xl leading-snug">ตอนเด็ก ๆ ตื่นมาทำอะไรเป็นอย่างแรกคะ</p>
      <div className="mt-4 flex items-center gap-4">
        <span className="btn-warm grid h-14 w-14 shrink-0 place-items-center rounded-full">
          <Mic size={24} />
        </span>
        <span className="flex h-10 flex-1 items-center justify-between overflow-hidden">
          {[10, 20, 30, 16, 36, 24, 12, 28, 18, 34, 12, 26, 20, 30, 14, 32, 16, 24].map((h, i) => (
            <span key={i} className="mo-bar w-1.5 rounded-full bg-gold-500" style={{ height: h, "--gap": "0.08s", ...mo(i, 0.8) } as React.CSSProperties} />
          ))}
        </span>
        <span className="tabular-nums">0:48</span>
      </div>
      <p className={`${LABEL} mt-4 border-t border-paper-300 pt-4`}>ถามต่อได้เลย</p>
      <p className="mo-pop mt-1.5 rounded-2xl bg-gold-200 px-4 py-2.5 font-medium" style={mo(0, 2.5)}>ขนมกล้วยของแม่ยายทำยังไงคะ</p>
    </>
  );
}

function Review() {
  return (
    <>
      <p>บ้านหลังแรกของยายอยู่ริมคลองบางปะกง</p>
      <p className="mo-fade mt-1.5 flex items-center gap-2 text-base text-verified-600" style={mo(0, 1)}>
        <Check size={19} className="mo-draw" /> ตรงกับเสียงท่าน
      </p>
      <p className="mt-4 border-t border-paper-300 pt-4">
        ยายตื่นตีห้าไปช่วยแม่หาบขนม และ
        <mark className="mo-sweep rounded px-1 text-warn-900" style={mo(0, 1.5)}>รักช่วงเวลานั้นที่สุด</mark>
      </p>
      <p className="mo-fade mt-1.5 flex items-center gap-2 text-base text-warn-900" style={mo(0, 2.3)}>
        <TriangleAlert size={19} className="shrink-0" /> ท่านไม่ได้พูดคำนี้
      </p>
      <div className="mt-4 flex gap-2.5">
        <span className="btn-warm rounded-xl px-5 py-2 font-medium">แก้ไข</span>
        <span className="rounded-xl border border-paper-400 px-5 py-2">ลบออก</span>
      </div>
    </>
  );
}

/** หน้าหนังสือ — ใช้ซ้ำในส่วนเทียบกับการอัดเสียงเก็บไว้เอง */
export function BookPage() {
  return (
    <>
      <p className="text-center font-book text-[1.35rem] font-bold">วัยเด็กริมคลอง</p>
      <div className="mt-3 space-y-3 font-book text-lg leading-loose">
        {["บ้านหลังแรกของยายอยู่ริมคลอง เป็นเรือนไม้ใต้ถุนสูง", "ยายตื่นตีห้าทุกวัน ไปช่วยแม่หาบขนมไปขาย"].map((t, i) => (
          <p key={t} className="mo-fade flex gap-3" style={{ "--gap": "0.7s", ...mo(i, 0.8) } as React.CSSProperties}>
            <span className="btn-warm mo-pop mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full">
              <Play size={15} fill="currentColor" className="ml-0.5" />
            </span>
            <span>{t}</span>
          </p>
        ))}
      </div>
    </>
  );
}

const ROWS = [
  {
    img: "wooden-house.webp",
    alt: "คุณยายนั่งอยู่บนพื้นเรือนไม้",
    pos: "50% 25%",
    text: "เลือกว่าท่านเป็นใคร แล้วขออนุญาตท่านก่อน ท่านตกลงแล้วจึงเริ่มอัดได้",
    Screen: Who,
  },
  {
    img: "grandpa-smile.webp",
    alt: "คุณตายิ้มให้กล้อง",
    pos: "52% 30%",
    text: "คุณอ่านคำถาม กดอัด แล้วฟังท่านเล่า ข้อละ 1–3 นาทีก็พอ",
    Screen: Talk,
  },
  {
    img: "photo-album.webp",
    alt: "มือของผู้สูงอายุถืออัลบั้มภาพเก่า",
    pos: "45% 50%",
    text: "ระบบเรียบเรียงเป็นเรื่องให้ คุณอ่านทวน ตรงไหนท่านไม่ได้พูดจะมีสีเตือน",
    Screen: Review,
  },
  {
    img: "grandma-boy.jpg",
    alt: "คุณยายอยู่กับหลานชาย",
    pos: "50% 30%",
    text: "เปิดอ่านบนมือถือ กดฟังเสียงท่าน ส่งให้พี่น้อง หรือพิมพ์เป็นเล่มก็ได้",
    Screen: BookPage,
  },
];
