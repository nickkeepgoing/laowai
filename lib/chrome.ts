/**
 * กติกากลางว่าหน้าไหนมีแถบนำทางแบบไหน
 *   แถบบน      ทุกหน้า ยกเว้น /book /deck (ซ่อนด้วย CSS) และ /admin (มีเมนูของตัวเอง)
 *   แท็บล่าง    มือถือ หลังล็อกอิน ยกเว้นหน้าที่ระบุใน hidesBottomTabs
 */

/**
 * หน้าที่ต้องไม่มีแถบแท็บล่างบนมือถือ
 *   /book   เครื่องอ่านล็อกความสูงจอและไม่เลื่อน แถบจะไปกินพื้นที่หน้ากระดาษ
 *   /cover/[id]/edit  จัดหน้าเต็มจอ เครื่องมืออยู่ล่างสุดแทน
 *   /deck   สไลด์ขนาดตายตัว
 *   /clip   คนที่สแกน QR เข้ามาไม่ใช่เจ้าของบัญชี
 *   /review  แถบล่างเป็นปุ่มยืนยันของหน้าแทน (ดู ReviewClient)
 *   /invite  หน้านี้มีเรื่องให้ตัดสินใจเรื่องเดียว คือรับหรือไม่รับ
 *   /interview/[id]  ถ้าเผลอแตะแท็บกลางคันจะเสียคลิปที่กำลังอัด
 */
export function hidesBottomTabs(pathname: string): boolean {
  if (pathname.startsWith("/book") || pathname.startsWith("/deck")) return true;
  if (/^\/cover\/[^/]+\/edit$/.test(pathname)) return true;
  if (pathname.startsWith("/clip") || pathname.startsWith("/review")) return true;
  if (pathname.startsWith("/invite")) return true;
  // /admin มีเมนูของตัวเอง (ดู app/admin/layout.tsx) แถบของแอปจะซ้อนกัน
  if (pathname.startsWith("/admin")) return true;
  if (pathname.startsWith("/interview/") && pathname !== "/interview/new") return true;
  return false;
}

/** หน้าที่ไม่มีปุ่มผู้ช่วย: อัดเสียง เครื่องอ่านหนังสือ สไลด์ คลิปที่แชร์ และแอดมิน */
export const hidesHelp = (pathname: string): boolean => /^\/(book|deck|clip|admin|invite)(\/|$)|^\/interview\/(?!new$)/.test(pathname);

/**
 * กัน open redirect: ?next= รับเฉพาะ path ในเว็บเราเอง
 * "//เว็บอื่น" และ "/\\เว็บอื่น" เบราว์เซอร์อ่านเป็นเว็บอื่นทั้งคู่ จึงต้องกันสองแบบ
 */
export function safeNext(v: unknown): string {
  const s = typeof v === "string" ? v : "";
  return /^\/(?![/\\])/.test(s) && !/[\t\r\n]/.test(s) ? s : "/library";
}

/** ลิงก์ตัวอย่างหนังสือ ใช้ร่วมกันหลายที่ */
export const DEMO_BOOK = "/book/demo-token-7f3a9c2e";

/** หน้าตั้งรหัสผ่านใหม่ เปิดจากลิงก์ในอีเมลหรือจากหน้าบัญชี */
export const NEW_PASSWORD = "/login/new-password";

/** ตั้งไว้ 15 นาทีหลังกดลิงก์ตั้งรหัสผ่านในอีเมล ไม่มีตัวนี้เปลี่ยนรหัสไม่ได้ แม้ล็อกอินค้างอยู่ */
export const FRESH_COOKIE = "laowai_fresh";
