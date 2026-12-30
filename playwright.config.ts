import { defineConfig } from "@playwright/test";

/**
 * เทสต์ด่านตรวจสิทธิ์ของ /admin และความเป็นส่วนตัวของไฟล์ส่งออก
 *
 * รันบนโหมด memory เสมอ (ล้าง key ของ Supabase/Gemini ทิ้ง) เพื่อให้รันได้ทุกเครื่อง
 * ไม่ต้องมีบัญชีจริง และไม่แตะฐานข้อมูลจริงของครอบครัว
 * ตัวตนในโหมดนี้มาจาก cookie ของ /api/dev-login ซึ่งปิดตายบน production
 *
 * เทสต์ยิง HTTP ตรง ๆ ไม่เปิดเบราว์เซอร์ จึงไม่ต้องดาวน์โหลด Chromium
 */
const PORT = 3210;

export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `npm run dev -- --port ${PORT}`,
    url: `http://localhost:${PORT}/`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: {
      ADMIN_EMAILS: "admin@test.local",
      // เว็บจริงอยู่บน Vercel ซึ่งเชื่อหัวบอก IP คนละตัวกับ Cloudflare (lib/guard.ts)
      VERCEL: "1",
      // ค่าว่างกันไม่ให้ .env.local ของเครื่องนั้นพาเทสต์ไปยิง Supabase/Gemini จริง
      SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_URL: "",
      SUPABASE_ANON_KEY: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      GEMINI_API_KEY: "",
    },
  },
});
