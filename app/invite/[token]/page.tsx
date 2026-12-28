import { redirect } from "next/navigation";
import Link from "next/link";
import { myProfile, peekInvite } from "@/lib/store";
import AcceptInvite from "./AcceptInvite";

// no-referrer: token อยู่ใน URL ห้ามหลุดไปกับ Referer ถ้ามีการโหลดของจากเว็บอื่น
export const metadata = { title: "คำเชิญเข้าทีม — เล่าไว้", robots: { index: false }, referrer: "no-referrer" as const };
export const dynamic = "force-dynamic";

/** หน้าที่ลิงก์เชิญพามา — ล็อกอินก่อน แล้วกดยอมรับเอง (ไม่รับอัตโนมัติ ดูเหตุผลใน /api/invite) */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const me = await myProfile();
  if (!me) redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
  const invite = await peekInvite(token);
  if (!invite) {
    return (
      <main className="mx-auto flex min-h-[70dvh] w-full max-w-md flex-col justify-center px-5 pt-24 pb-16">
        <div className="app-card p-7 text-center">
          <h1 className="font-serif text-2xl text-earth-900">ลิงก์เชิญนี้ใช้ไม่ได้แล้ว</h1>
          <p className="mt-3 text-earth-700">อาจถูกใช้ไปแล้ว หมดอายุ หรือถูกยกเลิก ขอลิงก์ใหม่จากเจ้าของทีมได้เลย</p>
          <Link href="/library" className="btn-warm mt-6 flex min-h-13 items-center justify-center rounded-2xl px-6 font-medium">
            กลับหน้าหลัก
          </Link>
        </div>
      </main>
    );
  }
  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-md flex-col justify-center px-5 pt-24 pb-16">
      <div className="app-card p-7 text-center">
        <h1 className="font-serif text-2xl text-earth-900">คุณได้รับเชิญเข้าทีมดูแลระบบ</h1>
        <dl className="mt-5 space-y-2 rounded-2xl bg-paper-100 p-4 text-left">
          {[
            ["เชิญโดย", invite.createdBy],
            ["สิทธิ์ที่ได้", invite.role === "owner" ? "เจ้าของ (เชิญและเอาคนออกได้)" : "แอดมิน (จัดการทีมไม่ได้)"],
            ["บัญชีของคุณ", me.email],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-sm text-earth-500">{k}</dt>
              <dd className="break-all text-earth-900">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-earth-700">
          คนในทีมเห็นตัวเลขรวมของทุกครอบครัว และเปิดอ่านเรื่องได้เฉพาะบ้านที่ยินยอม ทุกการเปิดถูกบันทึก
        </p>
        <AcceptInvite token={token} />
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 text-earth-700">
          <form action="/auth/signout" method="post">
            <input type="hidden" name="next" value={`/invite/${token}`} />
            <button type="submit" className="min-h-11 underline underline-offset-4">ใช้บัญชีอื่น</button>
          </form>
          <Link href="/library" className="inline-flex min-h-11 items-center underline underline-offset-4">ไม่รับ</Link>
        </div>
      </div>
    </main>
  );
}
