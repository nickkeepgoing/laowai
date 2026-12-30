/** คำแทนตัวของคนที่ถาม — คนถามอาจเป็นผู้ชาย ไม่ใช่ "หนู…คะ" เสมอ · ตั้งไว้ในโปรไฟล์ได้ */
export const SPEAKER = {
  nu: { me: "หนู", stmt: "นะคะ", ask: "ไหมคะ", label: "หนู … ค่ะ" },
  phom: { me: "ผม", stmt: "นะครับ", ask: "ไหมครับ", label: "ผม … ครับ" },
  // ลูกวัย 45–60 ถามพ่อแม่ ไม่เรียกตัวเองว่า "หนู" แล้ว และ "นะ/ไหม" ใช้ได้ทั้งชายหญิง
  luk: { me: "ลูก", stmt: "นะ", ask: "ไหม", label: "ลูก … นะ" },
  chan: { me: "ฉัน", stmt: "นะ", ask: "ไหม", label: "ฉัน … นะ" },
} as const;
export type Speaker = keyof typeof SPEAKER;
export const isSpeaker = (v: unknown): v is Speaker => typeof v === "string" && Object.hasOwn(SPEAKER, v);

/** คำถามในคลังลงท้ายด้วย "คะ" — อ่านออกเสียงจริงต้องเป็นคำของคนถาม · ใช้ตอนแสดงเท่านั้น ข้อความที่บันทึกยังเป็นต้นฉบับ */
export const sayAs = (q: string, by: Speaker) =>
  by === "nu" ? q : q.replace(/(นะ)?(คะ|ค่ะ)(?=$|[\s?])/g, (_, na = "") => na + (by === "phom" ? "ครับ" : "")).trim();
/** ยังไม่ได้ตั้งในโปรไฟล์: ถามพ่อแม่แบบลูก ถามปู่ย่าตายายแบบหลาน */
export const speakerFor = (saved: unknown, relation: string): Speaker =>
  isSpeaker(saved) ? saved : relation === "แม่" || relation === "พ่อ" ? "luk" : "nu";
