/**
 * กติกากลางว่าหน้าไหนมีแถบนำทางแบบไหน
 *   แถบบน      ทุกหน้า ยกเว้น /book /deck (ซ่อนด้วย CSS) และ /admin (มีเมนูของตัวเอง)
 *   แท็บล่าง    มือถือ หลังล็อกอิน ยกเว้นหน้าที่ระบุใน hidesBottomTabs
 */

/**
 * หน้าที่ต้องไม่มีแถบแท็บล่างบนมือถือ
 *   /book   เครื่องอ่านล็อกความสูงจอและไม่เลื่อน แถบจะไปกินพื้นที่หน้ากระดาษ
 *   /deck   สไลด์ขนาดตายตัว
 *   /clip   คนที่สแกน QR เข้ามาไม่ใช่เจ้าของบัญชี
 *   /review  แถบล่างเป็นปุ่มยืนยันของหน้าแทน (ดู ReviewClient)
 *   /interview/[id]  ถ้าเผลอแตะแท็บกลางคันจะเสียคลิปที่กำลังอัด
 */
export function hidesBottomTabs(pathname: string): boolean {
  if (pathname.startsWith("/book") || pathname.startsWith("/deck")) return true;
  if (pathname.startsWith("/clip") || pathname.startsWith("/review")) return true;
  // /admin มีเมนูของตัวเอง (ดู app/admin/layout.tsx) แถบของแอปจะซ้อนกัน
  if (pathname.startsWith("/admin")) return true;
  if (pathname.startsWith("/interview/") && pathname !== "/interview/new") return true;
  return false;
}

/** ลิงก์ตัวอย่างหนังสือ ใช้ร่วมกันหลายที่ */
export const DEMO_BOOK = "/book/demo-token-7f3a9c2e";

