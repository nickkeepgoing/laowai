export type ImageBytes = { bytes: Uint8Array; type: "image/png" | "image/jpeg" | "image/webp" };

/**
 * รูปที่ผู้ใช้ส่งมา → byte กับชนิดจริง · คืนข้อความบอกปัญหาถ้าใช้ไม่ได้
 * ดูชนิดจาก byte แรกของไฟล์ ไม่เชื่อ Content-Type หรือนามสกุลที่ browser ส่งมา
 * ไม่รับ SVG เพราะมี <script> ได้ เปิดไฟล์ตรง ๆ จะกลายเป็น XSS
 */
export async function readImage(f: Blob, maxBytes = 2 * 1024 * 1024): Promise<ImageBytes | string> {
  if (f.size > maxBytes) return `รูปใหญ่เกิน ${Math.round(maxBytes / 1024 / 1024)} MB`;
  const bytes = new Uint8Array(await f.arrayBuffer());
  const type = sniff(bytes);
  return type ? { bytes, type } : "รองรับเฉพาะรูป JPG, PNG หรือ WebP";
}

function sniff(b: Uint8Array): ImageBytes["type"] | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  const s = (a: number, z: number) => String.fromCharCode(...b.slice(a, z));
  if (b.length > 12 && s(0, 4) === "RIFF" && s(8, 12) === "WEBP") return "image/webp";
  return null;
}
