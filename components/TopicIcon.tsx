/**
 * ไอคอนหัวข้อชีวิต วาดเองทั้งชุด — แทนอีโมจิ ที่หน้าตาเปลี่ยนไปตามเครื่องและดูเหมือนเว็บที่ AI ทำ
 *
 * ภาษาภาพเดียวกันทุกตัว: เส้นน้ำตาลปลายมน + สีพาสเทลที่เหลื่อมจากเส้นนิดหนึ่งเหมือนภาพพิมพ์
 * เลือกของที่คนรุ่นพ่อแม่คุ้น: ว่าว หาบ ครก กระดานชนวน ลูกข่าง กระทง วิทยุ
 * เพิ่มหัวข้อใหม่ → เพิ่มภาพที่นี่ด้วย (ยังไม่มีภาพจะเห็นเป็นกรอบคำพูดแทน)
 */
const GOLD = "#f0c360";
const PEACH = "#f6b08e";
const MINT = "#a5d6b7";
const SKY = "#aecfe8";
const CREAM = "#fff6df";

/** [สีพื้น, เส้น] บนผืน 48×48 */
const ART: Record<string, [React.ReactNode, React.ReactNode]> = {
  // ว่าว
  childhood: [
    <>
      <path d="M31 5 42 20 21 33 17 14Z" fill={PEACH} />
      <path d="M31 5 42 20 27 19Z" fill={GOLD} />
    </>,
    <>
      <path d="M31 5 42 20 21 33 17 14Z" />
      <path d="M31 5 21 33M17 14 42 20" />
      <path d="M21 33c-7 0-1 7-7 8-3 .5-5-1-7 1" />
      <path d="m12 36 5 7M17 37l-5 5" />
    </>,
  ],
  // หาบของไปขาย
  work: [
    <>
      <path d="M4 28h15l-3 13H7Z" fill={GOLD} />
      <path d="M29 28h15l-3 13h-9Z" fill={MINT} />
      <path d="M6 28c1-5 10-5 11 0ZM31 28c1-5 10-5 11 0Z" fill={PEACH} />
    </>,
    <>
      <path d="M4 14C14 7 34 7 44 14" />
      <path d="M11.5 10.5 4 28h15ZM36.5 10.5 29 28h15Z" />
      <path d="m4 28 3 13h9l3-13M29 28l3 13h9l3-13M6 34.5h11M31 34.5h11" />
    </>,
  ],
  // จดหมายรัก
  love: [
    <>
      <rect x="5" y="12" width="38" height="27" rx="4" fill={CREAM} />
      <path d="M24 34c-6-4-9-7-9-11 0-5 7-6 9-1 2-5 9-4 9 1 0 4-3 7-9 11Z" fill={PEACH} />
    </>,
    <>
      <rect x="5" y="12" width="38" height="27" rx="4" />
      <path d="m6 15 9 7M42 15l-9 7M6 37l9-8M42 37l-9-8" />
      <path d="M24 34c-6-4-9-7-9-11 0-5 7-6 9-1 2-5 9-4 9 1 0 4-3 7-9 11Z" />
    </>,
  ],
  // ครกกับสาก
  recipe: [
    <>
      <path d="M8 22h32c0 9-4 14-10 16v4H18v-4C12 36 8 31 8 22Z" fill={GOLD} />
      <path d="m24 22 10-17c2-2 6 0 5 3l-8 14Z" fill={PEACH} />
      <path d="M13 22c0-6 8-7 10 0Z" fill={MINT} />
    </>,
    <>
      <path d="M6 22h36M8 22c0 9 4 14 10 16v4h12v-4c6-2 10-7 10-16" />
      <path d="m24 22 10-17c2-2 6 0 5 3l-8 14M13 22c0-6 8-7 10 0" />
      <path d="M14 29c1 2 2 3 4 4" />
    </>,
  ],
  // ตะเกียงเจ้าพายุ
  wisdom: [
    <>
      <path d="M17 37C10 31 12 20 19 17h10c7 3 9 14 2 20Z" fill={CREAM} />
      <path d="M24 22c5 5 5 11 0 12-5-1-5-7 0-12Z" fill={GOLD} />
      <path d="M12 37h24v6H12ZM20 11h8l2 6H18Z" fill={PEACH} />
    </>,
    <>
      <path d="M17 37C10 31 12 20 19 17h10c7 3 9 14 2 20" />
      <path d="M12 37h24v6H12ZM20 11h8l2 6H18Z" />
      <path d="M24 23c4 4 4 9 0 10-4-1-4-6 0-10Z" />
      <path d="M12 37C2 26 8 4 24 4s22 22 12 33" />
    </>,
  ],
  // กระดานชนวน
  school: [
    <>
      <rect x="5" y="7" width="38" height="30" rx="4" fill={GOLD} />
      <rect x="10" y="12" width="28" height="20" rx="2" fill={MINT} />
      <rect x="28" y="38" width="13" height="4" rx="2" fill={CREAM} />
    </>,
    <>
      <rect x="5" y="7" width="38" height="30" rx="4" />
      <rect x="10" y="12" width="28" height="20" rx="2" />
      <path d="M19 28v-7l2-1.5-2-2c2-3.5 10-3.5 10 1.5v9" />
      <path d="M8 42h13M28 42h12" />
    </>,
  ],
  // ลูกข่าง
  friends: [
    <>
      <path d="M8 19c0-8 32-8 32 0 0 9-12 13-16 23C20 32 8 28 8 19Z" fill={SKY} />
      <path d="M8 19c4 5 28 5 32 0 0 4-3 7-6 10-5 2-15 2-20 0-3-3-6-6-6-10Z" fill={GOLD} />
    </>,
    <>
      <path d="M8 19c0-8 32-8 32 0 0 9-12 13-16 23C20 32 8 28 8 19Z" />
      <path d="M8 19c4 5 28 5 32 0M14 29c5 2 15 2 20 0M24 13V5M21 5h6" />
      <path d="M5 34c1 3 3 5 6 6M43 34c-1 3-3 5-6 6" />
    </>,
  ],
  // กระทง
  festival: [
    <>
      <path d="M6 24c5 0 8 2 10 5 1-5 4-9 8-12 4 3 7 7 8 12 2-3 5-5 10-5-1 8-6 13-12 13H18C12 37 7 32 6 24Z" fill={PEACH} />
      <path d="M24 17c4 5 6 10 5 20H19c-1-10 1-15 5-20Z" fill={GOLD} />
      <path d="M24 3c3 3 3 7 0 8-3-1-3-5 0-8Z" fill={GOLD} />
    </>,
    <>
      <path d="M6 24c5 0 8 2 10 5 1-5 4-9 8-12 4 3 7 7 8 12 2-3 5-5 10-5-1 8-6 13-12 13H18C12 37 7 32 6 24Z" />
      <path d="M16 29c0 3 1 6 3 8M32 29c0 3-1 6-3 8M24 17v-6M24 3c3 3 3 7 0 8-3-1-3-5 0-8Z" />
      <path d="M5 43c3-3 6-3 9 0 3-3 7-3 10 0 3-3 7-3 10 0 3-3 6-3 9 0" />
    </>,
  ],
  // วิทยุทรานซิสเตอร์
  olddays: [
    <>
      <rect x="4" y="16" width="40" height="25" rx="5" fill={PEACH} />
      <circle cx="16" cy="28.5" r="7.5" fill={CREAM} />
      <rect x="28" y="21" width="12" height="6" rx="1.5" fill={GOLD} />
    </>,
    <>
      <rect x="4" y="16" width="40" height="25" rx="5" />
      <circle cx="16" cy="28.5" r="7.5" />
      <circle cx="16" cy="28.5" r="2" />
      <rect x="28" y="21" width="12" height="6" rx="1.5" />
      <path d="M12 16 36 5M29.5 34h.01M38 34h.01" />
    </>,
  ],
  // เปลเด็ก
  parenting: [
    <>
      <path d="M5 21h38c0 10-6 16-13 16H18C11 37 5 31 5 21Z" fill={SKY} />
      <path d="M27 21C27 12 33 7 41 8c2 4 3 8 2 13Z" fill={GOLD} />
      <circle cx="20" cy="17.5" r="5" fill={PEACH} />
    </>,
    <>
      <path d="M5 21h38c0 10-6 16-13 16H18C11 37 5 31 5 21Z" />
      <path d="M27 21C27 12 33 7 41 8c2 4 3 8 2 13" />
      <path d="M15 21c-2-10 12-10 10 0" />
      <path d="M8 41c9 4 23 4 32 0M15 36l-2 6M33 36l2 6" />
    </>,
  ],
  // เหรียญรางวัล
  dreams: [
    <>
      <path d="m15 26-5 15 6-2 4 5 4-13 4 13 4-5 6 2-5-15Z" fill={PEACH} />
      <circle cx="24" cy="18" r="13" fill={GOLD} />
      <path d="m24 10 2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8Z" fill={CREAM} />
    </>,
    <>
      <circle cx="24" cy="18" r="13" />
      <path d="m24 10 2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8Z" />
      <path d="m14 28-4 13 6-2 4 5 4-12 4 12 4-5 6 2-4-13" />
    </>,
  ],

  // ── ภาพของขั้นตอนและจุดขาย ใช้ในหน้าแรก ──
  elder: [
    <>
      <path d="M7 44c2-9 9-9 17-9s15 0 17 9Z" fill={MINT} />
      <circle cx="24" cy="24" r="12" fill={PEACH} />
      <path d="M12 23c0-15 24-15 24 0-6-1-9-3-11-6-3 4-7 6-13 6Z" fill={CREAM} />
      <circle cx="24" cy="8" r="4.5" fill={CREAM} />
    </>,
    <>
      <path d="M7 44c2-7 6-8 11-9M41 44c-2-7-6-8-11-9" />
      <circle cx="24" cy="24" r="12" />
      <path d="M12 23c6 0 10-2 13-6 2 3 5 5 11 6" />
      <circle cx="24" cy="8" r="4" />
      <path d="M18.5 26h.01M29.5 26h.01M20 30.5c2 2 6 2 8 0" />
    </>,
  ],
  mic: [
    <>
      <rect x="16" y="4" width="16" height="26" rx="8" fill={GOLD} />
      <path d="M16 17h16v5a8 8 0 0 1-16 0Z" fill={PEACH} />
    </>,
    <>
      <rect x="16" y="4" width="16" height="26" rx="8" />
      <path d="M16 17h16M22 11h4M9 22c0 20 30 20 30 0M24 37v7M16 44h16" />
    </>,
  ],
  check: [
    <>
      <rect x="6" y="5" width="28" height="38" rx="4" fill={CREAM} />
      <path d="m26 41 12-15 6 5-12 14-7 2Z" fill={GOLD} />
    </>,
    <>
      <path d="M34 22V9a4 4 0 0 0-4-4H10a4 4 0 0 0-4 4v30a4 4 0 0 0 4 4h9" />
      <path d="m26 39 12-14 6 5-12 14-7 2ZM12 15l2.5 2.5 4-5M24 15h4M12 26l2.5 2.5 4-5" />
    </>,
  ],
  book: [
    <>
      <path d="M24 13C18 8 10 8 4 10v28c6-2 14-2 20 3Z" fill={CREAM} />
      <path d="M24 13c6-5 14-5 20-3v28c-6-2-14-2-20 3Z" fill={GOLD} />
      <path d="m31 19 8 5-8 5Z" fill={PEACH} />
    </>,
    <>
      <path d="M24 13C18 8 10 8 4 10v28c6-2 14-2 20 3 6-5 14-5 20-3V10c-6-2-14-2-20 3Z" />
      <path d="M24 13v28" />
      <path d="m31 19 8 5-8 5ZM10 18c3-.5 6 0 8 1M10 25c3-.5 6 0 8 1" />
    </>,
  ],
  clock: [
    <>
      <circle cx="24" cy="26" r="17" fill={MINT} />
      <circle cx="24" cy="26" r="11" fill={CREAM} />
    </>,
    <>
      <circle cx="24" cy="26" r="17" />
      <path d="M24 17v9l6 4M12 5 5 12M36 5l7 7M12 39l-4 5M36 39l4 5" />
    </>,
  ],
  tag: [
    <path key="f" d="M22 6h17a3 3 0 0 1 3 3v17L24 43 6 25Z" fill={PEACH} />,
    <g key="l">
      <path d="M22 6h17a3 3 0 0 1 3 3v17L24 43 6 25ZM34 14h.01M17 25h.01M24 18h.01M17 31c5 2 11-3 11-9" />
    </g>,
  ],
};

const SPEECH: [React.ReactNode, React.ReactNode] = [
  <path key="f" d="M10 8h28a5 5 0 0 1 5 5v15a5 5 0 0 1-5 5H24L13 42v-9h-3a5 5 0 0 1-5-5V13a5 5 0 0 1 5-5Z" fill={GOLD} />,
  <g key="l">
    <path d="M10 8h28a5 5 0 0 1 5 5v15a5 5 0 0 1-5 5H24L13 42v-9h-3a5 5 0 0 1-5-5V13a5 5 0 0 1 5-5Z" />
    <path d="M14 17h20M14 24h12" />
  </g>,
];

/** ภาพประกอบล้วน ๆ มีชื่อหัวข้อเป็นตัวหนังสือข้าง ๆ เสมอ จึงซ่อนจาก screen reader */
export default function TopicIcon({ id, size = 24, className = "" }: { id?: string; size?: number; className?: string }) {
  const [fill, line] = (id && ART[id]) || SPEECH;
  return (
    <svg aria-hidden viewBox="0 0 48 48" width={size} height={size} className={`inline-block shrink-0 ${className}`}>
      <g transform="translate(1.5 1.5)">{fill}</g>
      {/* ตัวเล็กเส้นต้องหนาขึ้น ไม่งั้นจางหาย */}
      <g fill="none" stroke="#4a3522" strokeWidth={size < 32 ? 3 : 2.2} strokeLinecap="round" strokeLinejoin="round">
        {line}
      </g>
    </svg>
  );
}
