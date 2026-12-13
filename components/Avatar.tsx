/**
 * รูปโปรไฟล์ — มีรูปใช้รูป ไม่มีใช้อักษรแรกบนวงสีม่วงอ่อน
 * ใช้ทั้งเมนูบัญชี หน้าโปรไฟล์ และหน้าทีมงาน ให้หน้าตาเหมือนกันทุกที่
 */
export default function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold-200 to-gold-300 font-semibold text-ink-900"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {name.trim().slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}
