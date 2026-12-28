import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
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
