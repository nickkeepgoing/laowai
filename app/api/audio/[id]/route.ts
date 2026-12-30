/**
 * GET /api/audio/<คลิป>[?t=<รหัสลิงก์หนังสือ>] — ทางเดียวที่จะได้ยินเสียงของท่าน
 *
 * ถังเสียงเป็นถังปิด เซิร์ฟเวอร์ตรวจสิทธิ์ทุกครั้งแล้วส่งไฟล์ต่อให้ ที่อยู่จริงของไฟล์ไม่เคยออกไปถึงเบราว์เซอร์ จึง
 *   - ยกเลิกลิงก์หนังสือแล้วขอเสียงไม่ได้ทันที
 *   - เปิดหนังสือค้างไว้ข้ามวันก็ยังกดฟังได้ ไม่มีลิงก์ที่หมดอายุกลางเรื่อง
 *
 * ponytail: เสียงทุกไบต์วิ่งผ่านเซิร์ฟเวอร์ พอสำหรับหลักร้อยครอบครัว ถ้าค่าส่งข้อมูลสูงขึ้นค่อยย้ายไป CDN ที่ตรวจสิทธิ์ได้
 */

import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { openAudio } from "@/lib/store";

export const maxDuration = 60; // เน็ตช้าจนเกินเวลา เบราว์เซอร์ขอช่วงที่เหลือต่อเอง (Range)

const PASS = ["content-length", "content-range", "accept-ranges", "etag", "last-modified"];

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard(req, "audio", 1500, 10 * 60_000);
  if (denied) return denied;
  try {
    const file = await openAudio((await params).id, new URL(req.url).searchParams.get("t"), req.headers.get("range"));
    if (!file || (!file.ok && file.status !== 416)) return NextResponse.json({ error: "ไม่พบเสียงนี้" }, { status: 404 });
    const type = file.headers.get("content-type") ?? "";
    const headers = new Headers({
      // ไฟล์อยู่บนโดเมนเดียวกับเว็บแล้ว ต้องไม่มีทางถูกเปิดเป็นหน้าเว็บ
      "Content-Type": type.startsWith("audio/") ? type : "audio/webm",
      // เก็บได้เฉพาะในเครื่องคนฟัง และไม่นาน ลิงก์ที่ยกเลิกแล้วจะได้ไม่เล่นต่อจากของเก่า
      "Cache-Control": "private, max-age=600",
      "X-Robots-Tag": "noindex",
    });
    for (const h of PASS) if (file.headers.has(h)) headers.set(h, file.headers.get(h)!);
    return new Response(file.body, { status: file.status, headers });
  } catch (e) {
    console.error("[/api/audio]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "เปิดเสียงไม่ได้ ลองอีกครั้ง" }, { status: 502 });
  }
}
