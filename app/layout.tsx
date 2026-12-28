import type { Metadata } from "next";
import localFont from "next/font/local";
import SiteHeader from "@/components/SiteHeader";
import { ToastProvider } from "@/components/toast";
import "./globals.css";

/**
 * คู่ฟอนต์
 *
 * เนื้อหา: IBM Plex Sans Thai
 *   IBM จ้างโรงหล่อออกแบบให้เป็นฟอนต์ประจำองค์กร โครงสร้างตัวอักษรแน่น
 *   มีบุคลิกเป็นงานออกแบบจริง ต่างจาก Sarabun ที่เป็นฟอนต์ราชการซึ่งเห็นทุกที่จนจำไม่ได้
 *   และอ่านบนจอง่ายกว่า จึงไม่ต้องแลกความชัดเจนสำหรับผู้สูงอายุเลย
 *
 * หัวเรื่อง: Anuphan (ดูด้านล่าง) · หนังสือ: Trirong
 *
 * ไฟล์ฟอนต์อยู่ใน app/fonts (จาก Google Fonts สัญญาอนุญาต SIL OFL 1.1 ทั้งสามตระกูล)
 * ของเดิมใช้ next/font/google ซึ่งดึงไฟล์จาก Google ทุกครั้งที่ build
 * วันที่ 28 ธ.ค. 2026 Google ตอบกลับผิดรูปแบบ ทำให้ขึ้นเว็บไม่ได้ทั้งที่โค้ดไม่ผิด
 *
 * แต่ละตระกูลแยกไฟล์ไทยกับละติน unicode-range บอกเบราว์เซอร์ว่าตัวไหนใช้ไฟล์ไหน
 * ตัวไทยต้องปิด adjustFontFallback ไม่งั้น Arial สำรองจะแทรกมาก่อนไฟล์ละติน
 * (next/font อ่านค่าตอน build จึงต้องเขียนเป็นค่าตรง ๆ ใช้ตัวแปรร่วมกันไม่ได้)
 */
const plexThai = localFont({
  src: [
    { path: "./fonts/plex-thai-400.woff2", weight: "400" },
    { path: "./fonts/plex-thai-500.woff2", weight: "500" },
    { path: "./fonts/plex-thai-600.woff2", weight: "600" },
    { path: "./fonts/plex-thai-700.woff2", weight: "700" },
  ],
  variable: "--font-plex-thai",
  display: "swap",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+2D7, U+303, U+331, U+E01-E5B, U+200C-200D, U+25CC" }],
});
const plexLatin = localFont({
  src: [
    { path: "./fonts/plex-latin-400.woff2", weight: "400" },
    { path: "./fonts/plex-latin-500.woff2", weight: "500" },
    { path: "./fonts/plex-latin-600.woff2", weight: "600" },
    { path: "./fonts/plex-latin-700.woff2", weight: "700" },
  ],
  variable: "--font-plex-latin",
  display: "swap",
  declarations: [{ prop: "unicode-range", value: "U+0-FF, U+131, U+152-153, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+304, U+308, U+329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

/** หัวเรื่อง: Anuphan — ตัวหนาไม่มีหัว โครงเรขาคณิต ไฟล์เดียวครบทุกน้ำหนัก (variable font) */
const anuphanThai = localFont({
  src: "./fonts/anuphan-thai.woff2",
  weight: "500 700",
  variable: "--font-anuphan-thai",
  display: "swap",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+2D7, U+303, U+331, U+E01-E5B, U+200C-200D, U+25CC" }],
});
const anuphanLatin = localFont({
  src: "./fonts/anuphan-latin.woff2",
  weight: "500 700",
  variable: "--font-anuphan-latin",
  display: "swap",
  declarations: [{ prop: "unicode-range", value: "U+0-FF, U+131, U+152-153, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+304, U+308, U+329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

/** Trirong ใช้ในหน้าหนังสือกับบางคำในหน้าแรก จึงไม่โหลดล่วงหน้าในทุกหน้า */
const trirongThai = localFont({
  src: [
    { path: "./fonts/trirong-thai-400.woff2", weight: "400" },
    { path: "./fonts/trirong-thai-500.woff2", weight: "500" },
    { path: "./fonts/trirong-thai-600.woff2", weight: "600" },
    { path: "./fonts/trirong-thai-700.woff2", weight: "700" },
  ],
  variable: "--font-trirong-thai",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+2D7, U+303, U+331, U+E01-E5B, U+200C-200D, U+25CC" }],
});
const trirongLatin = localFont({
  src: [
    { path: "./fonts/trirong-latin-400.woff2", weight: "400" },
    { path: "./fonts/trirong-latin-500.woff2", weight: "500" },
    { path: "./fonts/trirong-latin-600.woff2", weight: "600" },
    { path: "./fonts/trirong-latin-700.woff2", weight: "700" },
  ],
  variable: "--font-trirong-latin",
  display: "swap",
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0-FF, U+131, U+152-153, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+304, U+308, U+329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

const fonts = [plexThai, plexLatin, anuphanThai, anuphanLatin, trirongThai, trirongLatin].map((f) => f.variable).join(" ");

/**
 * ทุกหน้าต้องสร้างสดตอนเปิด เพราะแถบบนขึ้นกับว่าใครล็อกอินอยู่
 *
 * ⚠️ ห้ามเอาออก: บน Cloudflare ค่าลับมีเฉพาะตอนรัน ไม่มีตอน build
 * Next จึงเข้าใจว่าหน้าแรกเป็นไฟล์นิ่ง แล้วเปิดจริงขึ้น error 500 (DYNAMIC_SERVER_USAGE)
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "เล่าไว้ — เก็บเรื่องชีวิตของท่านด้วยเสียงของท่านเอง",
  description:
    "AI ผู้ช่วยสัมภาษณ์ที่ช่วยให้หลานฟังเรื่องชีวิตของปู่ย่าตายาย แล้วเรียบเรียงเป็นหนังสือชีวิตที่ทุกย่อหน้ากดฟังเสียงจริงของท่านได้",
};

/**
 * ⚠️ ตัวแปรฟอนต์ต้องอยู่บน <html> ไม่ใช่ <body>
 *
 * Tailwind v4 ประกาศ --font-sans ไว้ที่ :root โดยอ้าง var(--font-plex-thai)
 * ถ้าตัวแปรนั้นอยู่บน body ตอน :root จะหาไม่เจอ ค่าเลยกลายเป็น invalid
 * แล้วทั้งเว็บตกไปใช้ฟอนต์ default ของเบราว์เซอร์ โดยไม่มี error ใด ๆ ให้เห็น
 * บั๊กนี้ทำให้ฟอนต์ที่ตั้งไว้ไม่เคยถูกใช้เลยตั้งแต่ต้น
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={fonts}>
      <body className="antialiased">
        {/* หน้าหนังสือซ่อน header เองด้วยคลาส no-print ตอนพิมพ์ */}
        <SiteHeader />
        {/* วางที่ root ไม่ใช่เฉพาะกลุ่มหลังล็อกอิน เพราะ /clip กับ /book ก็ควรแจ้งผลได้
            children ยังเป็น server component เหมือนเดิม Provider ไม่ได้ทำให้กลายเป็น client */}
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
