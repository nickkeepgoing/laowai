import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FRESH_COOKIE } from "@/lib/chrome";
import { currentUser } from "@/lib/supabase/server";
import LoginForm from "../LoginForm";

export const metadata = { title: "ตั้งรหัสผ่านใหม่ — เล่าไว้", robots: { index: false } };

/**
 * มาจากลิงก์ในอีเมล → กรอกรหัสใหม่ได้เลย
 * มาจากหน้าบัญชี → ส่งลิงก์ไปที่อีเมลของตัวเองก่อน คนที่หยิบมือถือที่ล็อกอินค้างไว้จึงเปลี่ยนรหัสของเจ้าของไม่ได้
 */
export default async function NewPasswordPage() {
  const user = await currentUser();
  if (!user?.email) redirect("/login");
  const fresh = (await cookies()).has(FRESH_COOKIE);
  return (
    <main className="mx-auto w-full max-w-md px-5 pt-10 pb-14">
      <LoginForm start={fresh ? "set" : "forgot"} next="/library" me={user.email} />
    </main>
  );
}
