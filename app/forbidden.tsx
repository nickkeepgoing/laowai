import Link from "next/link";

/** หน้า 403 — แสดงเมื่อบัญชีที่ล็อกอินอยู่ไม่ได้อยู่ในรายชื่อทีมงาน (ADMIN_EMAILS) */
export default function Forbidden() {
  return (
    <main className="relative grid min-h-[70vh] place-items-center px-5 text-center">
      <div className="relative">
        <p className="font-serif text-6xl text-gold-600">403</p>
        <h1 className="mt-5 font-serif text-2xl text-earth-900">ไม่มีสิทธิ์เข้าหน้านี้</h1>
        <p className="mt-3 max-w-sm text-lg leading-relaxed text-earth-700">
          หน้านี้สำหรับทีมงานเท่านั้น ถ้าคิดว่าควรเข้าได้ ให้แจ้งผู้ดูแลเพิ่มอีเมลของคุณ
        </p>
        <Link
          href="/library"
          className="mt-7 inline-block rounded-xl bg-ink-800 px-5 py-3 font-medium text-paper-50 transition hover:bg-ink-700"
        >
          กลับหน้าหลัก
        </Link>
      </div>
    </main>
  );
}
