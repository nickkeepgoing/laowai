import Link from "next/link";
import clsx from "clsx";
import TopicIcon from "./TopicIcon";

/** หัวข้อที่มีภาพถ่ายใน public/img/topic/<id>.webp · หัวข้อใหม่ที่ยังไม่มีภาพจะเห็นไอคอนแทน */
const PHOTOS = ["childhood", "work", "love", "recipe", "wisdom", "school", "friends", "festival", "olddays", "parenting", "dreams"];

/** การ์ดหัวข้อหนึ่งเรื่อง — ภาพถ่ายบน ชื่ออยู่ใต้ภาพ แบบเดียวกับหน้าแรก */
export default function TopicTile({ id, title, href, className }: { id: string; title: string; href: string; className?: string }) {
  return (
    <Link
      href={href}
      className={clsx("overflow-hidden rounded-2xl border border-paper-400 bg-paper-50 transition hover:border-gold-500", className)}
    >
      {PHOTOS.includes(id) ? (
        // ภาพย่อไว้แล้วราว 20 KB ไม่ต้องผ่าน next/image
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/img/topic/${id}.webp`} alt="" width={480} height={360} loading="lazy" className="aspect-[4/3] w-full object-cover" />
      ) : (
        <span className="grid aspect-[4/3] place-items-center bg-gold-200/60">
          <TopicIcon id={id} size={44} />
        </span>
      )}
      <span className="flex min-h-14 items-center justify-center px-2 py-2.5 text-center leading-snug font-semibold text-earth-900">
        {title}
      </span>
    </Link>
  );
}
