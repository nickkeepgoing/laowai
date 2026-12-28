import { WaveBars } from "@/components/layout";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { MailCheck } from "lucide-react";
import SiteFooterLinks from "@/components/SiteFooterLinks";
import { getContactUrl } from "@/lib/store";
import { hasSupabase } from "@/lib/env";
import { DEMO_BOOK, safeNext } from "@/lib/chrome";
import { currentUser } from "@/lib/supabase/server";

export const metadata = { title: "เข้าสู่ระบบ — เล่าไว้" };

/**
 * เข้าสู่ระบบกับสมัครเป็นปุ่มเดียวกัน (Google หรือลิงก์ทางอีเมล ไม่มีรหัสผ่านให้จำ)
 * ต้องบอกตรง ๆ ว่าคนใหม่ก็กดปุ่มนี้ได้ ไม่งั้นคนจะมองหาปุ่ม "สมัครสมาชิก"
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string; next?: string }>;
}) {
  const { error, sent, next } = await searchParams;
  const target = safeNext(next);
  if (await currentUser()) redirect(target);

  const again = `/login?next=${encodeURIComponent(target)}`;
  // เปิดจากในแอป LINE/Facebook: Google ไม่ให้ล็อกอินในเบราว์เซอร์ของแอป และบางเครื่องอัดเสียงไม่ได้
  const ua = (await headers()).get("user-agent") ?? "";
  const inLine = /\bLine\//.test(ua);
  const inFacebook = /FBAN|FBAV|Instagram/.test(ua);
  const starting = target.startsWith("/interview/new");

  return (
    <main className="landing mx-auto grid max-w-5xl gap-10 px-5 pt-6 pb-14 sm:px-6 lg:min-h-[calc(100dvh-5.5rem)] lg:grid-cols-2 lg:items-center lg:gap-14 lg:pt-6">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/img/grandma-smile.jpg"
        alt="คุณยายยิ้มกว้าง สวมงอบสาน"
        width={1000}
        height={1500}
        className="hidden h-[36rem] w-full rounded-[2rem] object-cover object-[50%_20%] lg:block"
      />

      <div className="mx-auto w-full max-w-md">
        {sent ? (
          <div role="status">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-gold-200 text-gold-600">
              <MailCheck size={30} />
            </span>
            <h1 className="mt-5 font-serif text-3xl text-earth-900">เปิดอีเมลแล้วกดลิงก์</h1>
            <p className="mt-3 text-lg text-earth-700">
              เราส่งไปที่ <strong className="break-all text-earth-900">{sent}</strong> แล้ว
            </p>
            <ul className="mt-5 list-disc space-y-1 pl-5 text-earth-700">
              <li>เปิดลิงก์ในเครื่องและเบราว์เซอร์เดียวกับที่ใช้อยู่ตอนนี้</li>
              <li>หาไม่เจอ ลองดูในโฟลเดอร์จดหมายขยะ</li>
              <li>ลิงก์ใช้ได้ครั้งเดียว ภายใน 1 ชั่วโมง</li>
            </ul>
            <Link href={again} className="mt-6 inline-flex min-h-12 items-center font-medium text-gold-600 underline underline-offset-4">
              ส่งใหม่ หรือเปลี่ยนอีเมล
            </Link>
          </div>
        ) : (
          <>
            <WaveBars className="mb-3" />
            <h1 className="text-[2.2rem] text-earth-900 sm:text-[2.8rem]" style={{ fontWeight: 700 }}>
              {starting ? "เข้าสู่ระบบก่อนเริ่มอัด" : "เข้าสู่ระบบ"}
            </h1>
            <p className="mt-3 text-lg text-earth-700">
              {starting
                ? "เรื่องของท่านจะได้เก็บไว้ในบัญชีของคุณ กลับมาฟังและทำหนังสือต่อได้"
                : "ใช้ครั้งแรกก็กดปุ่มเดียวกัน ไม่มีรหัสผ่านให้ต้องจำ"}
            </p>

            {!hasSupabase() && (
              <p className="mt-6 rounded-2xl border border-warn-500/50 bg-warn-200/60 px-4 py-3 text-warn-900">
                โหมดสาธิต ยังไม่ได้เปิดระบบล็อกอิน
              </p>
            )}
            {inLine && (
              <a
                href={`${again}&openExternalBrowser=1`}
                className="btn-warm mt-6 flex min-h-14 items-center justify-center rounded-2xl px-5 text-center text-lg font-medium"
              >
                เปิดในเบราว์เซอร์ก่อน แล้วค่อยล็อกอิน
              </a>
            )}
            {inFacebook && (
              <p className="mt-6 rounded-2xl bg-gold-200/60 px-4 py-3 text-earth-900">
                กดเมนู ⋯ มุมขวาบน แล้วเลือก “เปิดในเบราว์เซอร์” ก่อนล็อกอิน
              </p>
            )}
            {error && (
              <p role="alert" className="mt-6 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-red-700">
                {error}
              </p>
            )}

            <form action="/auth/signin" method="post" className="mt-7">
              <input type="hidden" name="provider" value="google" />
              <input type="hidden" name="next" value={target} />
              <button
                type="submit"
                className="elev-2 flex min-h-15 w-full items-center justify-center gap-3 rounded-2xl border border-paper-400 bg-paper-50 px-5 text-lg font-medium text-earth-900 transition hover:border-gold-400"
              >
                <GoogleMark />
                ใช้บัญชี Google
              </button>
            </form>

            <div className="my-6 flex items-center gap-4 text-earth-700">
              <span className="h-px flex-1 bg-paper-400" />
              หรือ
              <span className="h-px flex-1 bg-paper-400" />
            </div>

            <form action="/auth/signin" method="post">
              <input type="hidden" name="next" value={target} />
              <label htmlFor="email" className="font-medium text-earth-900">
                อีเมลของคุณ
              </label>
              <input
                id="email"
                type="email"
                name="email"
                required
                autoComplete="email"
                inputMode="email"
                placeholder="name@gmail.com"
                className="mt-2 block min-h-14 w-full rounded-2xl border border-paper-400 bg-paper-50 px-4 text-lg text-earth-900 placeholder:text-earth-500 focus:border-gold-400 focus:ring-4 focus:ring-gold-200/50 focus:outline-none"
              />
              <button type="submit" className="btn-warm mt-3 min-h-14 w-full rounded-2xl px-5 text-lg font-medium transition">
                ส่งลิงก์เข้าสู่ระบบ
              </button>
            </form>

            <p className="mt-6 text-earth-700">
              เราใช้แค่ชื่อ อีเมล และรูปโปรไฟล์ เพื่อรู้ว่าเป็นคุณ เข้าใช้งานถือว่ารับทราบ{" "}
              <Link href="/privacy" className="underline underline-offset-4">
                นโยบายความเป็นส่วนตัว
              </Link>
            </p>
          </>
        )}

        <p className="mt-6 border-t border-paper-300 pt-4 text-earth-700">
          ยังไม่แน่ใจ{" "}
          <Link href={DEMO_BOOK} className="inline-flex min-h-11 items-center font-medium text-gold-600 underline underline-offset-4">
            เปิดหนังสือตัวอย่างดูก่อน
          </Link>
        </p>
        <SiteFooterLinks privacy={false} contactUrl={await getContactUrl()} className="!justify-start" />
      </div>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59A14.5 14.5 0 0 1 9.77 24c0-1.6.27-3.15.76-4.59l-7.98-6.19A23.94 23.94 0 0 0 0 24c0 3.88.93 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
