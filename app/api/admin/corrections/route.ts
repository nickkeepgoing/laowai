/**
 * /api/admin/corrections — ตรวจคู่คำถิ่น (เฉพาะทีมงาน)
 *
 * GET  → รายการคู่คำถิ่นทั้งหมดพร้อมสถานะ
 * POST → { id, status: "accepted" | "rejected" | "pending" }  (pending = ย้อนกลับ)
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
    await adminReviewCorrection(admin, String(body.id), status);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
