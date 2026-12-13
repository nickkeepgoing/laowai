import Link from "next/link";
import { forbidden, notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { adminSessionDetail } from "@/lib/store";
import { REGION_LABEL, RELATION_LABEL, fmtDate } from "@/lib/analytics";
import { Block, ConfigProblem } from "@/components/admin";

export const metadata = { title: "เนื้อหาครอบครัว — ดูแลระบบ" };

/**
 * เนื้อหาจริงของ 1 ครอบครัว
 *
 * ⚠️ เปิดได้เฉพาะครอบครัวที่ติ๊ก "ยอมให้ทีมอ่าน" — ไม่ยอม = 403 แม้คนเปิดจะเป็นแอดมิน
 * ทุกการเปิดถูกบันทึกลง admin_access_log ก่อนแสดงผล ถ้าบันทึกไม่ได้ก็ไม่แสดง
 * ไม่แสดงชื่อผู้เล่าและความสัมพันธ์ เพราะงานวิจัยไม่จำเป็นต้องรู้
 */
export default async function SessionDetailPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const admin = await requireAdmin(`/admin/research/${sessionId}`);

  let d;
  try {
    d = await adminSessionDetail(admin, sessionId);
  } catch (e) {
    return <ConfigProblem message={e instanceof Error ? e.message : String(e)} />;
  }
  if (d === null) notFound();
  if (d === "forbidden") forbidden();

  const s = d.session;
  return (
    <>
      <Link href="/admin/research" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-earth-700 hover:text-earth-900">
        <ArrowLeft size={17} aria-hidden /> ข้อมูลวิจัย
      </Link>
      <h1 className="font-serif text-3xl text-earth-900">เนื้อหาของครอบครัว</h1>
      <p className="mt-2 text-lg text-earth-700">
        {s.region ? REGION_LABEL[s.region] : "ไม่ระบุภาค"} · {RELATION_LABEL[s.relationCategory]} · เริ่ม {fmtDate(s.createdAt)}
      </p>
      <p className="mt-3 rounded-2xl bg-warn-200/50 px-4 py-3 text-warn-900">
        การเปิดหน้านี้ถูกบันทึกแล้ว ({admin.email}) · ห้ามคัดลอกชื่อคนที่ท่านพูดถึงออกไปใช้นอกงานวิจัย
      </p>

      {d.chapters.map((ch) => (
        <Block key={ch.id} title={`บท: ${ch.title}${ch.approved ? " (ครอบครัวยืนยันแล้ว)" : ""}`}>
          <div className="space-y-3 font-serif text-lg leading-relaxed text-earth-900">
            {ch.paragraphs.map((p) => (
              <p key={p.id}>{p.text}</p>
            ))}
          </div>
        </Block>
      ))}

      {d.clips.map((c, i) => (
        <Block key={c.id} title={`คลิป ${i + 1}: ${c.question}`}>
          {/* บทถอดเสียงอยู่ข้างล่างเครื่องเล่น ทำหน้าที่แทนคำบรรยาย */}
          <audio controls preload="none" src={c.audioUrl} className="w-full" />
          <p className="mt-3 whitespace-pre-wrap leading-relaxed text-earth-800">{c.transcript}</p>
          <p className="mt-2 text-sm text-earth-500">
            เรื่องที่ AI ดึงได้ {c.claims.length} ข้อ · ตรวจผ่าน {c.claims.filter((x) => x.verified).length} ข้อ
          </p>
        </Block>
      ))}
    </>
  );
}
