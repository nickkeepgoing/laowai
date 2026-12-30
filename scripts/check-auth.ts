/** ด่านรหัสผ่านและข้อความผิดพลาดของหน้าเข้าสู่ระบบ */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { authErrorCode, loginUrl, weakPassword } from "../lib/auth-error.ts";

for (const p of ["short1", "12345678", "87654321", "11111111", "password1", "Qwerty123", "somchai99", "x".repeat(73) + "ab1"])
  assert.equal(weakPassword(p, "somchai@gmail.com"), true, `ต้องไม่รับ ${p}`);
for (const p of ["khanom-kluay9", "บ้านริมคลอง", "correct horse"]) assert.equal(weakPassword(p, "somchai@gmail.com"), false, `ต้องรับ ${p}`);

const log = console.error;
console.error = () => {};
assert.equal(authErrorCode({ code: "invalid_credentials", message: "Invalid login credentials" }), "wrong");
assert.equal(authErrorCode({ code: "over_email_send_rate_limit", message: "email rate limit exceeded" }), "many");
assert.equal(authErrorCode({ code: "email_address_not_authorized", message: "Email address not authorized" }), "mail");
assert.equal(authErrorCode({ code: "otp_expired", message: "Email link is invalid or has expired" }), "expired");
assert.equal(authErrorCode({ code: "bad_code_verifier", message: "code challenge does not match" }), "browser");
assert.equal(authErrorCode({ code: "same_password", message: "New password should be different from the old password." }), "same");
assert.equal(authErrorCode("อะไรก็ไม่รู้"), "failed");
console.error = log;
assert.equal(loginUrl("https://a.th", { error: "wrong", next: "/book/x" }), "https://a.th/login?error=wrong&next=%2Fbook%2Fx");

// แบบอีเมลใน Supabase: ลิงก์ต้องตรงกับที่ app/auth/callback รับ และใช้เฉพาะตัวแปรที่ Supabase รู้จัก
for (const [file, type] of [["reset-password", "recovery"], ["confirm-signup", "email"]]) {
  const html = readFileSync(`supabase/emails/${file}.html`, "utf8");
  assert.deepEqual([...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]), [`{{ .SiteURL }}/auth/callback?type=${type}&amp;token_hash={{ .TokenHash }}`], file);
  assert.deepEqual([...html.matchAll(/{{ (.*?) }}/g)].map((m) => m[1]), [".Email", ".SiteURL", ".TokenHash"], file);
}
console.log("✅ รหัสผ่านและข้อความผิดพลาดถูกต้อง");
