/**
 * 🔒 สัญญากลาง (FROZEN CONTRACT) — เล่าไว้
 *
 * ไฟล์นี้คือข้อตกลงระหว่างสาย Engine (นิค) กับสาย Face (ศิลป)
 * ห้ามแก้โดยไม่ตกลงกันทั้งสองฝ่าย เพราะทั้งสองสายเขียนโค้ดพร้อมกันอยู่
 *
 * ถ้าจำเป็นต้องเพิ่ม field ให้ "เพิ่มแบบ optional" เท่านั้น
 * ห้ามเปลี่ยนชื่อ field เดิม ห้ามลบ ห้ามเปลี่ยน type เดิม
 */

/**
 * Claim = หน่วยความจริง 1 ชิ้นที่ดึงมาจากสิ่งที่ผู้สูงอายุเล่า
 *
 * หัวใจของทั้งโปรเจกต์อยู่ที่ `quote`:
 * มันต้องเป็น "ถ้อยคำต้นฉบับคำต่อคำ" ที่มีอยู่จริงใน transcript
 * เราตรวจด้วยโค้ด (verifyClaim) ไม่ใช่ให้ AI ตรวจ AI
 */
export type Claim = {
  /** "c1", "c2", ... ไม่ซ้ำกันภายใน session เดียว */
  id: string;
  /** ถ้อยคำต้นฉบับคำต่อคำ ห้ามเกลา ห้ามย่อ — ใช้ตรวจสอบว่ามีอยู่จริงใน transcript */
  quote: string;
  /** ย่อความสั้น ๆ ไว้ให้มนุษย์อ่านบนการ์ด */
  summary: string;
  /** ตำแหน่งในไฟล์เสียง (ms) — ใช้ให้ <AudioPlayer> seek ไปที่ช่วงนี้ */
  startMs: number;
  endMs: number;
  /** ผลลัพธ์จาก verifyClaim() — false = AI แต่งเกินต้นฉบับ → ทิ้ง ไม่เอาไปเรียบเรียง */
  verified: boolean;
};

/** Clip = การอัดเสียง 1 ครั้ง = 1 คำถาม 1 คำตอบ */
export type Clip = {
  id: string;
  sessionId: string;
  /** คำถามที่หลานถามก่อนกดอัด */
  question: string;
  /** URL ไฟล์เสียง (Supabase Storage หรือ /demo/*.mp3 ตอน dev) */
  audioUrl: string;
  durationMs: number;
  /** ข้อความถอดเสียงเต็ม — เป็น "แหล่งความจริง" ที่ทุก claim ต้องอ้างอิงได้ */
  transcript: string;
  claims: Claim[];
  /** คำถามต่อ 3 ข้อที่ AI เสนอให้หลานถาม */
  nextQuestions: string[];
  createdAt: string;
  /** ชื่อเรื่องที่คุยอยู่ตอนอัด (optional — คลิปก่อน v10 ไม่มี ต้องเดาจากคำถาม) */
  topic?: string;
};

/** Paragraph = 1 ย่อหน้าในหนังสือ ต้องอ้าง claim อย่างน้อย 1 อันเสมอ */
export type Paragraph = {
  id: string;
  text: string;
  /** ต้องมีอย่างน้อย 1 เสมอ ถ้าว่าง = ย่อหน้านี้ไม่มีหลักฐาน = ห้ามพิมพ์ */
  claimIds: string[];
  /**
   * ประโยคที่ระบบจับได้ว่า "เขียนเกินจากต้นฉบับ"
   * UI ต้องแสดงเป็นไฮไลต์สีเหลืองให้ครอบครัวตรวจ
   * ว่างเปล่า = ผ่าน
   */
  flags: string[];
};

/** Chapter = 1 บทในหนังสือ = 1 หัวข้อชีวิต */
export type Chapter = {
  id: string;
  sessionId: string;
  /** "วัยเด็ก" | "การทำงาน" | "ความรัก" | "สูตรอาหาร" | "คำสอน" */
  title: string;
  paragraphs: Paragraph[];
  /** ครอบครัวกดยืนยันแล้วหรือยัง — ถ้ายัง ห้ามสร้างหนังสือ */
  approved: boolean;
  /** token สุ่มสำหรับ /book/[token] และ QR — เพิกถอนได้ */
  shareToken: string;
  /** claim ที่ยกมาเปิดบทเป็นคำพูดของท่านคำต่อคำ (optional — ไม่มี = ให้ lib/book.ts เลือก) */
  quoteId?: string;
};

/**
 * รูปครอบครัวในหนังสือ (v11)
 *
 * ผูกกับ "ถ้อยคำของท่าน" (claim) ไม่ผูกกับย่อหน้า เพราะเรียบเรียงใหม่เมื่อไร ย่อหน้าเปลี่ยน แต่ถ้อยคำไม่เปลี่ยน
 * รูปจึงไปกับเรื่องเดิมเสมอ และหายไปพร้อมเรื่องเมื่อครอบครัวลบ
 */
export type Photo = {
  id: string;
  sessionId: string;
  /** null = รูปหน้าปก หรือรูปที่ใส่เพิ่มในหน้าจัดเล่ม (claimId = "free") */
  clipId: string | null;
  claimId: string | null;
  /** ลิงก์ชั่วคราวจากถังปิด หมดอายุเอง */
  url: string;
  /** ครอบครัวเขียนเอง ไม่ใช่คำของท่าน */
  caption: string;
  w: number;
  h: number;
  createdAt: string;
};

/** ภาคของผู้เล่า — ใช้ติดป้ายให้ dataset ภาษาถิ่น (ดู Correction) */
export type Region = "central" | "north" | "northeast" | "south";

/**
 * ความถี่ที่ลูกหลานได้กลับไปเจอท่าน
 *
 * ถามตอนเริ่ม session เพราะ mentor บอกว่า "พอเรามีหน้าลูกค้าชัด
 * เลยทำให้เรารู้ว่าลูกค้าต้องการอะไร" → เก็บจากผู้ใช้จริงตั้งแต่วันแรก
 * ดีกว่าเดา persona เอาเองในสไลด์
 */
export type VisitFrequency = "together" | "weekly" | "monthly" | "fewTimesAYear";

/** Session = การเก็บเรื่องของผู้สูงอายุ 1 ท่าน */
export type Session = {
  id: string;
  /** "ยายสมจิต" */
  elderName: string;
  /** "ยายของนิค" — ใช้แสดงบนหน้าหนังสือและหน้า /clip */
  relation: string;
  topic: string;
  /** เสียงที่ผู้สูงอายุพูดคำว่ายินยอมด้วยตัวเอง — null = ยังไม่ได้ขอ = ห้ามอัดต่อ */
  consentAudioUrl: string | null;
  createdAt: string;
  /** ข้อมูล persona (optional — session เก่าไม่มี) */
  region?: Region;
  visitFrequency?: VisitFrequency;
  /**
   * ความยินยอมแยก 2 ข้อ (optional — session เก่าไม่มี = ถือว่าไม่ยอม)
   * เสียงยินยอมด้านบนยังบังคับเหมือนเดิม สองข้อนี้เป็นเรื่องการใช้ข้อมูลต่อ
   */
  /** ยอมให้ทีมวิจัยเปิดอ่านเนื้อหาจริงได้ (บทถอดเสียง ย่อหน้า) */
  researchConsent?: boolean;
  /** ยอมให้ผูกคู่คำถิ่นกลับไปที่เสียงเพื่อฝึก AI */
  audioTrainingConsent?: boolean;
  /** ถ้อยคำความยินยอมฉบับที่ครอบครัวเห็นตอนติ๊ก */
  consentVersion?: string;
  /**
   * ขอความยินยอมแบบไหน (optional — session เก่าไม่มี = อัดเสียง)
   * voice = ท่านพูดยินยอมเอง (มี consentAudioUrl) · written = หลานอ่านข้อความให้ฟังแล้วยืนยันเป็นลายลักษณ์อักษร
   */
  consentMethod?: "voice" | "written";
  /** ข้อความยินยอมที่อ่านให้ท่านฟังจริง ๆ (เก็บไว้เป็นหลักฐาน เพราะประโยคเปลี่ยนตามชื่อท่าน) */
  consentText?: string;
  /** จังหวัดบ้านเกิดของท่าน ไม่บังคับ — ช่วยแยกสำเนียงได้ละเอียดกว่าภาค ไม่ส่งออกในไฟล์วิจัย */
  province?: string;
  /** เล่มรวมทุกบทของท่าน (optional — มีตั้งแต่ v11) token นี้ถือเป็นกุญแจ ห้ามส่งให้คนที่ไม่ใช่เจ้าของ */
  bookToken?: string;
  bookTitle?: string;
  /** คำจากครอบครัวที่อยู่หน้าแรกของเล่ม และชื่อคนเขียน */
  bookNote?: string;
  bookBy?: string;
};

/** เอกสารยินยอมหนึ่งฉบับที่ผู้เล่าเซ็นแล้ว — ข้อความเต็มที่ท่านเห็นจริง พร้อมลายเซ็นหรือรูปถ่าย */
export type ConsentRecord = {
  sessionId: string;
  signerName: string;
  version: string;
  document: string;
  /** ลิงก์อายุสั้น ไม่ใช่ลิงก์สาธารณะ */
  signatureUrl: string | null;
  photoUrl: string | null;
  createdAt: string;
};

/**
 * Correction = คู่ข้อความ "AI ถอดผิด → คนแก้ถูก" 1 คู่
 *
 * mentor แนะว่าต้องเก็บตัวอย่างคำถิ่น และบอกว่ามนุษย์ต้องเป็นคนแก้
 * สองอย่างนั้นคืออันเดียวกัน: ทุกครั้งที่ครอบครัวแก้คำ เราได้ข้อมูล 1 คู่
 * ยิ่งมีครอบครัวใช้มาก dataset ภาษาถิ่นยิ่งโต → เป็น moat ที่คู่แข่งไล่ไม่ทัน
 *
 * ⚠️ ความเป็นส่วนตัว: ค่าตั้งต้นเก็บ "เฉพาะคู่ข้อความ + ภาค" เท่านั้น
 * ไม่เก็บเสียง ไม่เก็บชื่อ ไม่ผูกกลับไปที่คลิป
 * จะผูก clipId/spanStartMs ได้ต่อเมื่อครอบครัวติ๊กยินยอมแยกต่างหาก
 * (proposal เราประกาศไว้ว่าไม่เอาเสียงไปฝึกโมเดลโดยไม่มีความยินยอมแยก)
 */
export type Correction = {
  id: string;
  /** AI ถอดว่าอะไร */
  asrText: string;
  /** ครอบครัวแก้เป็นอะไร */
  humanText: string;
  region?: Region;
  /** มีค่าเฉพาะเมื่อ optIn = true */
  clipId?: string | null;
  spanStartMs?: number | null;
  createdAt: string;
  /** ทีมงานตรวจแล้วหรือยัง — ต้อง accepted ก่อนถึงจะเข้า dataset ฝึก AI */
  status?: CorrectionStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
};

export type CorrectionStatus = "pending" | "accepted" | "rejected";

/** ---- รูปแบบ response ของ API (สาย Face เรียกผ่าน fetch) ---- */

/** POST /api/analyze — ส่งไฟล์เสียงขึ้นไป ได้ clip ที่ผ่านการ verify แล้วกลับมา */
export type AnalyzeResponse = {
  clip: Clip;
  /** จำนวน claim ที่ AI สร้างมาแต่ตรวจไม่ผ่านแล้วถูกทิ้ง — เอาไปโชว์บน UI ได้เลย */
  droppedClaims: number;
};

/** POST /api/compose — ส่ง claim ทั้งหัวข้อ ได้บทที่เรียบเรียงแล้ว */
export type ComposeResponse = {
  chapter: Chapter;
  /** ย่อหน้าที่มีหลักฐานครบ / ย่อหน้าทั้งหมด — ควรเป็น x/x เสมอ */
  verifiedParagraphs: number;
  totalParagraphs: number;
};

/** หัวข้อชีวิต 1 หัวข้อ พร้อมชุดคำถาม (มาจาก data/questions.json) */
export type Topic = {
  id: string;
  title: string;
  /** emoji หรือชื่อ icon จาก lucide */
  icon: string;
  description: string;
  questions: {
    /** id คงที่จาก question_bank ("childhood-1") — ใช้ผูกสถิติของคำถาม (optional) */
    id?: string;
    text: string;
    /** true = หัวข้อที่อาจกระทบใจ ต้องให้หลานเลือกเองว่าจะถามไหม */
    sensitive?: boolean;
  }[];
};

/* ───────────── v3: admin + analytics (เพิ่มใหม่ ไม่กระทบของเดิม) ───────────── */

/**
 * ชนิดของเหตุการณ์ที่บันทึก — ไม่มีข้อมูลส่วนตัว
 * ⚠️ meta เก็บได้แค่ตัวเลขและรหัส ห้ามใส่ข้อความที่ผู้ใช้พิมพ์หรือพูด
 */
export type EventType =
  | "session_started"
  | "consent_recorded"
  | "clip_submitted"
  | "analyze_ok"
  | "analyze_fail"
  | "compose_ok"
  | "compose_fail"
  | "chapter_approved"
  | "paragraph_edited"
  | "flag_resolved"
  | "question_asked"
  | "question_skipped"
  | "book_opened"
  | "qr_opened"
  | "forget_used";

export type AppEvent = {
  id: string;
  type: EventType;
  sessionId: string | null;
  region: Region | null;
  meta: Record<string, string | number | boolean | null>;
  createdAt: string;
};

/** ที่มาของคำถามที่ถาม — ใช้ดูว่าคำถามต่อที่ AI เสนอถูกใช้จริงแค่ไหน */
export type QuestionSource = "bank" | "ai_suggested" | "custom";

export type ParagraphEdit = {
  id: string;
  chapterId: string;
  paragraphId: string;
  /** null เมื่อ session ไม่ได้ยอมให้วิจัย */
  aiText: string | null;
  finalText: string | null;
  editDistance: number;
  lenDelta: number;
  createdAt: string;
};

/** หลักฐานการลบ (PDPA) — มีแค่จำนวน ไม่มีเนื้อหาที่ถูกลบ */
export type DeletionLog = {
  id: string;
  sessionId: string | null;
  userId: string | null;
  clipsRemoved: number;
  claimsRemoved: number;
  paragraphsRemoved: number;
  correctionsRemoved: number;
  createdAt: string;
};

export type Feedback = {
  id: string;
  sessionId: string | null;
  rating: number | null;
  text: string;
  page: string;
  read: boolean;
  createdAt: string;
};

export type AdminAccessLog = {
  id: string;
  adminEmail: string;
  sessionId: string | null;
  viewed: string;
  createdAt: string;
};

/** 1 แถวใน question_bank */
export type BankQuestion = {
  id: string;
  topic: string;
  text: string;
  order: number;
  hidden: boolean;
  sensitive: boolean;
};

/** สมาชิกทีมดูแลระบบที่เพิ่มจากหน้า /admin/team (เจ้าของระบบอยู่ใน ADMIN_EMAILS ไม่อยู่ในตารางนี้) */
export type TeamMember = {
  email: string;
  addedBy: string;
  createdAt: string;
  /** owner = เพิ่ม/เอาออก/เปลี่ยนสิทธิ์คนอื่นได้ เท่ากับคนใน ADMIN_EMAILS · ไม่มีค่า = admin (แถวเก่าก่อน v7) */
  role?: AdminRole;
};

export type AdminRole = "owner" | "admin";

/** ลิงก์เชิญเข้าทีม — เก็บแค่ hash ของ token ตัวจริงไม่อยู่ในฐานข้อมูล */
export type AdminInvite = {
  id: string;
  role: AdminRole;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
};

/** ชื่อและรูปที่ผู้ใช้ตั้งเองในหน้า /account (ชนะชื่อ/รูปจาก Google) */
export type Profile = {
  email: string;
  name: string;
  avatar: string | null;
  /** ผู้ใช้เรียกตัวเองกับท่านว่าอะไร (คีย์ใน lib/speaker.ts) */
  speaker?: string;
};
