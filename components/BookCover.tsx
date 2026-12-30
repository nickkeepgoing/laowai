/**
 * ปกหนังสือ — ใช้แบบเดียวกันทุกที่: ในเครื่องอ่าน ตอนพิมพ์ หน้าหลัก และหน้าจัดเล่ม
 * ทุกขนาดเป็น cqw (ร้อยละของความกว้างปก) ย่อเป็นรูปเล็กแล้วสัดส่วนเท่าเดิม
 *
 * มีรูปท่าน → รูปเต็มปก · ไม่มี → ปกผ้าสีทอง มีลายเสียงของท่านเป็นภาพแทน
 */

import clsx from "clsx";
import "./book-cover.css";

/** ป้ายให้หน้าจัดเล่มแกะปกออกเป็นชิ้นที่ย้ายได้ (rip ใน app/book/[token]/own.tsx) */
const tag = (o: object) => JSON.stringify(o);
const PHOTO = tag({ kind: "photo", photo: "cover", fx: 50, fy: 28 });
const NAME = tag({ kind: "text", src: "name" });
const TITLE = tag({ kind: "text", src: "title" });
const FREE = tag({ kind: "text" });
const SPINE = tag({ kind: "spine" });

export default function BookCover({
  name,
  title,
  photo,
  wave,
  className,
}: {
  name: string;
  title: string;
  photo?: string | null;
  /** <Wave> ของเสียงท่าน */
  wave?: React.ReactNode;
  className?: string;
}) {
  const size = name.length > 22 ? 6.6 : name.length > 13 ? 8.6 : 11.4;
  return (
    <div className={clsx("bk-cover", !photo && "bk-cover--cloth", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img src={photo} alt={`รูปของ${name}`} data-i={PHOTO} className="bk-cover__photo" />}
      <div className="bk-cover__text">
        {wave && <div className="bk-cover__wave">{wave}</div>}
        <p data-i={NAME} className="bk-cover__name" style={{ fontSize: `${size}cqw` }}>
          {name}
        </p>
        <p data-i={TITLE} className="bk-cover__title">{title}</p>
        <p data-i={FREE} className="bk-cover__mark">เล่าไว้</p>
      </div>
      <span data-i={SPINE} className="bk-cover__spine" aria-hidden />
    </div>
  );
}
