import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";
// ปกติคือ *.supabase.co · ใส่โดเมนจาก env ด้วย เผื่อวันหน้าใช้โดเมนของตัวเอง
const own = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)?.trim();
const files = ["https://*.supabase.co", ...(own && URL.canParse(own) ? [new URL(own).origin] : [])].join(" ");

/**
 * หน้าเว็บโหลดและส่งข้อมูลไปได้แค่ที่ในรายการนี้ ถ้าวันหนึ่งมีโค้ดแปลกปลอมหลุดเข้ามา จะส่งเสียงหรือบทถอดเสียงออกไปเว็บอื่นไม่ได้
 *
 * - 'unsafe-inline' ของ script: Next ฝังข้อมูลหน้าเป็น script ในหน้า ponytail: เข้มกว่านี้ต้องออก nonce ทุกคำขอใน middleware
 * - ไม่ใส่ form-action: ปุ่ม Google ส่งฟอร์มแล้วเด้งไปหน้าล็อกอินขององค์กรผู้ใช้ได้ (โดเมนอะไรก็ได้) ใส่แล้วคนกลุ่มนั้นเข้าไม่ได้
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  `img-src 'self' data: blob: ${files} https://*.googleusercontent.com`,
  `media-src 'self' data: blob: ${files}`,
  `connect-src 'self' data: blob:${dev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // ห้ามเว็บอื่นเอาหน้าเราไปซ้อนแล้วหลอกให้กด "ลบข้อมูล"
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
      // ลิงก์หนังสือมีรหัสลับอยู่ใน URL: ห้ามค้นเจอใน Google และห้ามส่งต่อ URL ให้เว็บอื่น
      ...["/book/:path*", "/clip/:path*"].map((source) => ({
        source,
        headers: [
          { key: "X-Robots-Tag", value: "noindex" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      })),
    ];
  },
  experimental: {
    /*
     * เปิดใช้ forbidden() เพื่อให้หน้า /admin ตอบ HTTP 403 จริง
     * ถ้าแค่ return หน้า "ไม่มีสิทธิ์" ธรรมดา สถานะจะเป็น 200
     * ซึ่งทำให้เทสต์และเครื่องมือตรวจความปลอดภัยแยกไม่ออกว่าถูกกันจริงหรือไม่
     */
    authInterrupts: true,
  },
};

export default nextConfig;
