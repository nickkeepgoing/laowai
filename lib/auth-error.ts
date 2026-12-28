/** ข้อความผิดพลาดของ Supabase Auth เป็นภาษาอังกฤษล้วน แปลเป็นสิ่งที่ผู้ใช้ต้องทำต่อ */
export function authErrorThai(raw: string | undefined): string {
  const s = (raw ?? "").toLowerCase();
  if (/rate limit|security purposes|too many/.test(s))
    return "ส่งอีเมลบ่อยเกินไป รอสักครู่แล้วลองใหม่ หรือใช้บัญชี Google แทน";
  if (/code verifier|code challenge|flow state/.test(s))
    return "ต้องเปิดลิงก์ในเบราว์เซอร์เดียวกับที่ขอลิงก์ไว้ ลองขอลิงก์ใหม่จากเครื่องนี้";
  if (/expired|invalid|already/.test(s) && /link|token|otp|code/.test(s))
    return "ลิงก์หมดอายุหรือถูกใช้ไปแล้ว ขอลิงก์ใหม่ได้เลย";
  if (/email/.test(s) && /invalid|valid/.test(s)) return "อีเมลไม่ถูกต้อง ลองตรวจตัวสะกดอีกครั้ง";
  if (/access_denied|denied|cancel/.test(s)) return "ยังไม่ได้เข้าสู่ระบบ ลองกดใหม่อีกครั้ง";
  console.error("[auth]", raw);
  return "เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง";
}

/** ลิงก์กลับหน้า login พร้อมข้อความ และจำปลายทางเดิมไว้ */
export const loginUrl = (origin: string, q: { error?: string; sent?: string; next?: string }) =>
  `${origin}/login?${new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => Boolean(e[1])))}`;
