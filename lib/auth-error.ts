/**
 * ข้อผิดพลาดของ Supabase Auth เป็นภาษาอังกฤษล้วน แปลเป็นสิ่งที่ผู้ใช้ต้องทำต่อ
 *
 * ส่งผ่าน URL เป็นรหัสสั้นเท่านั้น ไม่ใช่ข้อความ ไม่งั้นใครก็ทำลิงก์มาที่หน้าเข้าสู่ระบบจริงของเรา
 * แล้วเขียนข้อความหลอกเองได้ (เช่น "บัญชีถูกระงับ โทร…")
 */
export const AUTH_ERRORS = {
  many: "ลองถี่เกินไป รอสักครู่แล้วลองใหม่",
  wrong: "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
  browser: "เปิดลิงก์คนละเบราว์เซอร์กับที่ขอไว้ ขอลิงก์ใหม่แล้วเปิดในเครื่องนี้",
  expired: "ลิงก์หมดอายุหรือถูกใช้ไปแล้ว ขอลิงก์ใหม่ได้เลย",
  email: "อีเมลไม่ถูกต้อง ลองตรวจตัวสะกดอีกครั้ง",
  weak: "รหัสผ่านเดาง่ายเกินไป ใช้อย่างน้อย 8 ตัว ปนตัวอักษรกับตัวเลข",
  same: "รหัสนี้ใช้อยู่แล้ว ตั้งรหัสใหม่ที่ไม่เหมือนเดิม",
  mail: "ระบบส่งอีเมลขัดข้อง ใช้บัญชี Google ไปก่อนได้",
  stale: "ลิงก์ตั้งรหัสผ่านหมดเวลาแล้ว ขอลิงก์ใหม่อีกครั้ง",
  cancelled: "ยังไม่ได้เข้าสู่ระบบ ลองกดใหม่อีกครั้ง",
  setup: "ระบบเข้าสู่ระบบยังไม่พร้อมใช้งาน",
  failed: "ทำไม่สำเร็จ ลองใหม่อีกครั้ง",
} as const;

export type AuthErrorCode = keyof typeof AUTH_ERRORS;

export function authErrorCode(e: { message?: string; code?: string } | string | null | undefined): AuthErrorCode {
  const raw = typeof e === "string" ? e : `${e?.code ?? ""} ${e?.message ?? ""}`;
  const s = raw.toLowerCase();
  if (/rate.limit|security purposes|too many/.test(s)) return "many";
  if (/invalid.(login.)?credentials/.test(s)) return "wrong";
  if (/not.authorized|error sending/.test(s)) {
    // ยังไม่ได้ต่อบริการส่งอีเมลของตัวเอง (docs/CLOUDFLARE.md ข้อ 3)
    console.error("[auth] ส่งอีเมลไม่ได้:", raw);
    return "mail";
  }
  if (/same.password|different from the old/.test(s)) return "same";
  if (/weak.password|password should/.test(s)) return "weak";
  if (/code.verifier|code.challenge|flow.state/.test(s)) return "browser";
  if (/expired|invalid|already/.test(s) && /link|token|otp|code/.test(s)) return "expired";
  if (/email/.test(s) && /invalid|valid/.test(s)) return "email";
  if (/access_denied|denied|cancel/.test(s)) return "cancelled";
  console.error("[auth]", raw);
  return "failed";
}

/** ลิงก์กลับหน้า login พร้อมรหัสข้อผิดพลาด และจำปลายทางเดิมไว้ */
export const loginUrl = (origin: string, q: { error?: AuthErrorCode; next?: string }) =>
  `${origin}/login?${new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => Boolean(e[1])))}`;

/** ยาวพอ ไม่ใช่ตัวเดียวซ้ำ ๆ ไม่ใช่รหัสยอดฮิต และไม่ใช่ชื่ออีเมลตัวเอง · 72 คือเพดานของ bcrypt */
export function weakPassword(password: string, email = ""): boolean {
  const p = password.toLowerCase();
  return (
    password.length < 8 ||
    password.length > 72 ||
    new Set(p).size < 4 ||
    "0123456789012345678909876543210".includes(p) ||
    /^(password|qwerty|abcd?1234|iloveyou|asdfghjk)\d*!?$/.test(p) ||
    (email !== "" && p.replace(/\d+$/, "") === email.split("@")[0].toLowerCase().replace(/\d+$/, ""))
  );
}
