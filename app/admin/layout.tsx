import AdminNav from "@/components/AdminNav";
import { currentAdmin } from "@/lib/admin";

export const metadata = { title: "ดูแลระบบ — เล่าไว้", robots: { index: false } };
// ทุกหน้าในนี้อ่านข้อมูลสดและตรวจสิทธิ์ทุกครั้ง ห้าม cache เป็นหน้า static
export const dynamic = "force-dynamic";

/**
 * โครงของหน้าดูแลระบบ
 *
 * ⚠️ layout นี้ไม่ใช่ด่านตรวจสิทธิ์ (ด่านจริงคือ requireAdmin() ในทุกหน้า)
 * มันแค่ตัดสินว่าจะวาดเมนูไหม คนที่ไม่ใช่ทีมงานจึงเห็นหน้า 403 เปล่า ๆ ไม่เห็นแม้แต่ชื่อเมนู
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  if (!admin) return children;
  return (
    <div className="admin-shell lg:flex">
      <AdminNav email={admin.email} />
      <main className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
