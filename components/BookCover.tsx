/**
 * ปกหนังสือ — ใช้แบบเดียวกันทุกที่: ในเครื่องอ่าน ตอนพิมพ์ หน้าหลัก และหน้าจัดเล่ม
 * ทุกขนาดเป็น cqw (ร้อยละของความกว้างปก) ย่อเป็นรูปเล็กแล้วสัดส่วนเท่าเดิม
 *
 * มีรูปท่าน → รูปเต็มปก · ไม่มี → ปกผ้าสีทอง มีลายเสียงของท่านเป็นภาพแทน
 */

import clsx from "clsx";
import "./book-cover.css";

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
      {photo && <img src={photo} alt={`รูปของ${name}`} className="bk-cover__photo" />}
      <div className="bk-cover__text">
        {wave && <div className="bk-cover__wave">{wave}</div>}
        <p className="bk-cover__name" style={{ fontSize: `${size}cqw` }}>
          {name}
        </p>
        <p className="bk-cover__title">{title}</p>
        <p className="bk-cover__mark">เล่าไว้</p>
      </div>
      <span className="bk-cover__spine" aria-hidden />
    </div>
  );
}
