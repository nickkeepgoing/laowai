import { postJson } from "./api";
import type { Photo } from "./types";

/**
 * ย่อรูปในเบราว์เซอร์ก่อนส่ง — รูปจากกล้องมือถือมัก 4–12 MB
 * วาดลง canvas ใหม่ ได้ JPEG เสมอแม้ต้นทางเป็น HEIC และข้อมูลที่ฝังมา (พิกัด GPS รุ่นมือถือ) หายไปหมด
 * โยน error เมื่อเบราว์เซอร์เปิดไฟล์นั้นไม่ได้ (เช่น HEIC บน Windows)
 */
export async function shrink(file: File, max = 1400, quality = 0.82): Promise<{ blob: Blob; w: number; h: number }> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("แปลงรูปไม่ได้"))), "image/jpeg", quality));
  return { blob, w: c.width, h: c.height };
}

/** ส่งเข้า /api/photo · 2000px = พิมพ์เต็มหน้า A5 ได้คมชัด (ราว 340 dpi) */
export const forPrint = (file: File) => shrink(file, 2000, 0.86);

export type Shrunk = Awaited<ReturnType<typeof shrink>>;

/** ส่งรูปเข้าหนังสือ · ไม่มี clipId = รูปปก · free = รูปที่ใส่เพิ่มในหน้าจัดเล่ม */
export async function sendPhoto(pic: Shrunk, to: { sessionId: string; clipId?: string; claimId?: string; caption?: string; free?: "1" }): Promise<Photo> {
  const body = new FormData();
  body.set("photo", pic.blob, "photo.jpg");
  for (const [k, v] of Object.entries({ ...to, w: pic.w, h: pic.h })) if (v !== undefined) body.set(k, String(v));
  return (await postJson<{ photo: Photo }>("/api/photo", { method: "POST", body })).photo;
}

/** ด้านยาวต่ำกว่านี้ พิมพ์เต็มความกว้างหน้าแล้วเริ่มแตก */
export const TOO_SMALL = 1000;
