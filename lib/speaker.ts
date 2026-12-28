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
