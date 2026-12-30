import { myProfile } from "@/lib/store";
import NavBar from "./NavBar";
import BottomTabs from "./BottomTabs";
import HelpBot from "./HelpBot";
import { isAdmin } from "@/lib/admin";

/**
 * อ่านสถานะล็อกอินฝั่ง server แล้วส่งให้แถบนำทางทั้งสองอัน
 * ทำแบบนี้เพื่อไม่ให้มีจังหวะกระพริบจาก "ยังไม่รู้ว่าใครล็อกอิน" ซึ่งดูไม่โปรตอน demo
 *
 * นำทางมีสองชุด: แถบบน (ทุกหน้า มีรูปโปรไฟล์ + เมนูบัญชีเมื่อล็อกอิน) และแถบแท็บล่างบนมือถือ
 * อ่านสถานะครั้งเดียวแล้วส่งให้ทั้งคู่ จะได้ไม่ยิง Supabase ซ้ำ
 */
export default async function SiteHeader() {
  const me = await myProfile();
  const signedIn = Boolean(me);
  // ลิงก์ดูแลระบบเป็นความสะดวกเท่านั้น ด่านจริงอยู่ที่ requireAdmin() ในทุกหน้า /admin
  const admin = signedIn && (await isAdmin());

  return (
    <>
      <NavBar signedIn={signedIn} name={me?.name ?? ""} email={me?.email ?? ""} avatar={me?.avatar ?? undefined} admin={admin} />
      <BottomTabs signedIn={signedIn} />
      <HelpBot />
    </>
  );
}
