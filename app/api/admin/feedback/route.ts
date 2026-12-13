/**
 * /api/admin/feedback — อ่านและทำเครื่องหมายความเห็นผู้ใช้ (เฉพาะทีมงาน)
 *
 * GET  → รายการความเห็นทั้งหมด
 * POST → { id, read: boolean }  หรือ  { all: true } = อ่านแล้วทั้งหมด
 */

import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin";
import { adminFeedbackList, adminMarkAllFeedback, adminMarkFeedback } from "@/lib/store";

export async function GET() {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  try {
    return NextResponse.json({ feedback: await adminFeedbackList(admin, null) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  try {
    const body = await req.json().catch(() => ({}));
    if (body.all === true) {
      await adminMarkAllFeedback(admin);
      return NextResponse.json({ ok: true });
    }
    if (!body.id) return NextResponse.json({ error: "ต้องระบุ id" }, { status: 400 });
    await adminMarkFeedback(admin, String(body.id), body.read !== false);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
