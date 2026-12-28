/** กันขึ้นเว็บจริงแบบลืมตั้งโดเมน — QR ในหนังสือที่พิมพ์แล้วแก้ไม่ได้ · รันก่อน build สำหรับ Cloudflare */
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? "";
if (!/^https:\/\/[^/]+$/.test(url) || /localhost|example\./.test(url)) {
  console.error(`❌ ตั้ง NEXT_PUBLIC_SITE_URL เป็นโดเมนจริงก่อน build (ตอนนี้: "${url}") เช่น https://laowai.example.workers.dev ไม่มี / ปิดท้าย`);
  process.exit(1);
}
console.log(`✅ ลิงก์แชร์และ QR จะชี้ไปที่ ${url}`);
