import Link from "next/link";
import { DEMO_BOOK } from "@/lib/chrome";
import { Phrases, WaveBars } from "./layout";

/** ลิงก์หนังสือ/เสียงที่เปิดไม่ได้ — บอกว่าทำอะไรต่อได้ ไม่ทิ้งไว้กับข้อความเปล่า ๆ */
export default function LinkProblem({ title, body }: { title: string; body: string }) {
  return (
    <main className="mx-auto grid min-h-[70dvh] max-w-md place-items-center px-6 text-center">
      <div>
        <WaveBars className="mb-4 justify-center" />
        <h1 className="text-[2rem] leading-[1.3] text-earth-900" style={{ fontWeight: 700 }}><Phrases>{title}</Phrases></h1>
        <p className="mt-3 text-lg text-earth-700"><Phrases>{body}</Phrases></p>
        <Link href={DEMO_BOOK} className="btn-warm mt-6 inline-flex min-h-14 items-center rounded-2xl px-7 text-lg font-medium">
          ดูตัวอย่างหนังสือ
        </Link>
      </div>
    </main>
  );
}
