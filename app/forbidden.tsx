import Link from "next/link";

/** หน้า 403 — แสดงเมื่อบัญชีที่ล็อกอินอยู่ไม่ได้อยู่ในทีมดูแลระบบ */
export default function Forbidden() {
  return (
    <main className="relative grid min-h-[70vh] place-items-center px-5 text-center">
      <div className="relative">
        <p className="font-serif text-6xl text-gold-600">403</p>
        <h1 className="mt-5 font-serif text-2xl text-earth-900">ไม่มีสิทธิ์เข้าหน้านี้</h1>
        <p className="mt-3 max-w-sm text-lg leading-relaxed text-earth-700">
          หน้านี้สำหรับทีมงานเท่านั้น ถ้าคุณอยู่ในทีม ขอลิงก์เชิญจากเจ้าของทีมได้เลย
        </p>
        <Link
          href="/library"
          className="mt-7 inline-block rounded-2xl btn-warm px-5 py-3 font-medium transition"
        >
          กลับหน้าหลัก
        </Link>
      </div>
    </main>
  );
}
