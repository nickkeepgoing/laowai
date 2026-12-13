/**
 * POST /api/admin/revoke — เพิกถอนลิงก์หนังสือตามที่ครอบครัวขอ (เฉพาะทีมงาน)
 *
 * body JSON: { link }  วางได้ทั้งลิงก์เต็ม (…/book/<token> หรือ …/clip/<token>) หรือ token เปล่า
 * ลิงก์และ QR เดิมใช้ไม่ได้ทันที ครอบครัวเห็นลิงก์ใหม่ในหน้าตรวจของตัวเอง
 */

import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin";
import { adminRevokeShareToken } from "@/lib/store";

export async function GET() {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  return NextResponse.json({ error: "ใช้ POST เท่านั้น" }, { status: 405 });
}

export async function POST(req: Request) {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  try {
    const body = await req.json().catch(() => ({}));
    const raw = String(body.link ?? "").trim();
    const token = (raw.match(/\/(?:book|clip)\/([\w-]+)/)?.[1] ?? raw).replace(/[?#].*$/, "");
    if (!/^[\w-]{8,128}$/.test(token)) {
      return NextResponse.json({ error: "ลิงก์ไม่ถูกต้อง วางลิงก์หนังสือที่ครอบครัวส่งมาทั้งบรรทัด" }, { status: 400 });
    }
    const ok = await adminRevokeShareToken(admin, token);
    if (!ok) return NextResponse.json({ error: "ไม่พบหนังสือของลิงก์นี้ อาจถูกเพิกถอนไปแล้ว" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
