import Link from "next/link";
import { ArrowRight, UserPlus } from "lucide-react";
import { Page } from "@/components/layout";
import type { Session } from "@/lib/types";
import TopicIcon from "@/components/TopicIcon";

/**
 * มีผู้เล่าอยู่แล้ว กด "เริ่มเล่า" ต้องถามก่อนว่าคุยกับใคร
 * ของเดิมพาไปกรอกชื่อและขอความยินยอมใหม่ทุกครั้ง ยายคนเดียวจึงกลายเป็นหลายคนในคลัง
 */
export default function WhoFirst({
  elders,
  about,
  topicId,
  query: q,
}: {
  elders: Session[];
  /** เรื่องที่เลือกมาจากหน้าก่อน */
  about?: string;
  topicId?: string;
  query: string;
}) {
  const row =
    "group flex min-h-20 items-center gap-4 rounded-3xl p-4 transition";
  return (
    <Page width="form">
      <h1 className="font-serif text-3xl text-earth-900">วันนี้คุยกับใคร</h1>
      {about && (
        <p className="mt-2 flex items-center gap-2 text-lg text-earth-700">
          <TopicIcon id={topicId} size={28} /> {about}
        </p>
      )}
      <ul className="mt-6 space-y-3">
        {elders.map((s) => (
          <li key={s.id}>
            <Link href={`/interview/${s.id}${q && `?${q}`}`} className={`${row} app-card`}>
              <span className="grid h-13 w-13 shrink-0 place-items-center rounded-full bg-gold-200 font-serif text-xl text-earth-900">
                {s.elderName.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-serif text-xl text-earth-900">{s.elderName}</span>
                {s.relation && <span className="block text-earth-700">{s.relation}</span>}
              </span>
              <ArrowRight size={20} className="shrink-0 text-earth-500 transition group-hover:translate-x-1" />
            </Link>
          </li>
        ))}
        <li>
          <Link
            href={`/interview/new?new=1${q && `&${q}`}`}
            className={`${row} border-2 border-dashed border-paper-400 text-lg text-earth-800 hover:border-gold-400 hover:bg-gold-200/40`}
          >
            <span className="grid h-13 w-13 shrink-0 place-items-center rounded-full bg-paper-200">
              <UserPlus size={20} />
            </span>
            ท่านอื่น
          </Link>
        </li>
      </ul>
    </Page>
  );
}
