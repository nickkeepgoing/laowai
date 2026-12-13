import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
