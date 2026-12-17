import Link from "next/link";
import { DEMO_BOOK } from "@/lib/chrome";

/** ลิงก์หนังสือ/เสียงที่เปิดไม่ได้ — บอกว่าทำอะไรต่อได้ ไม่ทิ้งไว้กับข้อความเปล่า ๆ */
export default function LinkProblem({ title, body }: { title: string; body: string }) {
  return (
    <main className="mx-auto grid min-h-[70dvh] max-w-md place-items-center px-6 text-center">
      <div>
        <h1 className="font-serif text-2xl text-earth-900">{title}</h1>
        <p className="mt-3 text-earth-700">{body}</p>
        <Link href={DEMO_BOOK} className="btn-warm mt-6 inline-flex min-h-13 items-center rounded-2xl px-6 font-medium">
          ดูตัวอย่างหนังสือ
        </Link>
      </div>
    </main>
  );
}
