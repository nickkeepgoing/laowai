import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// ไม่มีหน้าที่ใช้ ISR จึงไม่ต้องตั้งที่เก็บ cache (R2/KV) เพิ่ม
export default defineCloudflareConfig();
