/**
 * /api/admin/corrections — ตรวจคู่คำถิ่น (เฉพาะทีมงาน)
 *
 * GET  → รายการคู่คำถิ่นทั้งหมดพร้อมสถานะ
 * POST → { id, status: "accepted" | "rejected" | "pending", humanText? }  (pending = ย้อนกลับ, humanText = แก้คำก่อนรับ)
 */

import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin";
import { adminCorrections, adminReviewCorrection } from "@/lib/store";
import type { CorrectionStatus } from "@/lib/types";

const STATUSES: CorrectionStatus[] = ["pending", "accepted", "rejected"];

export async function GET() {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  try {
    return NextResponse.json({ corrections: await adminCorrections(admin) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  try {
    const body = await req.json().catch(() => ({}));
    const status = String(body.status) as CorrectionStatus;
    if (!body.id || !STATUSES.includes(status)) {
      return NextResponse.json({ error: "ต้องระบุ id และสถานะ" }, { status: 400 });
    }
    const humanText = typeof body.humanText === "string" ? body.humanText.trim().slice(0, 200) : undefined;
    await adminReviewCorrection(admin, String(body.id), status, humanText || undefined);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
