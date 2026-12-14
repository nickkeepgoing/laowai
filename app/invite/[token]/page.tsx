import { redirect } from "next/navigation";
import { myProfile } from "@/lib/store";
import AcceptInvite from "./AcceptInvite";

// no-referrer: token อยู่ใน URL ห้ามหลุดไปกับ Referer ถ้ามีการโหลดของจากเว็บอื่น
export const metadata = { title: "คำเชิญเข้าทีม — เล่าไว้", robots: { index: false }, referrer: "no-referrer" as const };
export const dynamic = "force-dynamic";

/** หน้าที่ลิงก์เชิญพามา — ล็อกอินก่อน แล้วกดยอมรับเอง (ไม่รับอัตโนมัติ ดูเหตุผลใน /api/invite) */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const me = await myProfile();
  if (!me) redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-md flex-col justify-center px-5 pt-24 pb-16">
      <div className="app-card p-7 text-center">
        <h1 className="font-serif text-2xl text-earth-900">คุณได้รับเชิญเข้าทีมดูแลระบบ</h1>
        <p className="mt-3 text-earth-700">
          จะเข้าทีมด้วยบัญชี <strong className="text-earth-900">{me.email}</strong>
        </p>
        <p className="mt-2 text-sm text-earth-500">
          คนในทีมเห็นตัวเลขรวมของทุกครอบครัว และเปิดอ่านเรื่องได้เฉพาะบ้านที่ยินยอม ทุกการเปิดถูกบันทึก
        </p>
        <AcceptInvite token={token} />
      </div>
    </main>
  );
}
