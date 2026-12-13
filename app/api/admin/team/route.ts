/**
 * /api/admin/team — ทีมดูแลระบบ
 *
 * GET  → รายชื่อทีมงานที่ถูกเชิญ (ทุกคนในทีมดูได้)
 * POST → { action: "add" | "remove", email }  เฉพาะเจ้าของระบบ (อยู่ใน ADMIN_EMAILS)
 *
 * ทำไมให้แค่เจ้าของเชิญได้: คนในทีมเห็นข้อมูลรวมของทุกครอบครัว
 * ถ้าใครก็เชิญต่อได้ รายชื่อทีมจะงอกเองโดยไม่มีใครรับผิดชอบ
 */

import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin";
import { ADMIN_EMAILS } from "@/lib/env";
import { adminTeamAdd, adminTeamList, adminTeamRemove, isEmail, normalizeEmail } from "@/lib/store";

export async function GET() {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  try {
    return NextResponse.json({ owners: ADMIN_EMAILS, members: await adminTeamList(admin) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  if (!admin.owner) {
    return NextResponse.json({ error: "เฉพาะเจ้าของระบบเท่านั้นที่เพิ่มหรือเอาคนออกจากทีมได้" }, { status: 403 });
  }
  try {
    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(String(body.email ?? ""));
    if (!isEmail(email)) return NextResponse.json({ error: "อีเมลไม่ถูกต้อง" }, { status: 400 });
    if (ADMIN_EMAILS.includes(email)) {
      return NextResponse.json(
        { error: "อีเมลนี้เป็นเจ้าของระบบอยู่แล้ว (เปลี่ยนได้ที่ ADMIN_EMAILS บน Vercel เท่านั้น)" },
        { status: 400 }
      );
    }
    if (body.action === "add") {
      const r = await adminTeamAdd(admin, email);
      return NextResponse.json({ ok: true, exists: r === "exists" });
    }
    if (body.action === "remove") {
      await adminTeamRemove(admin, email);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "ไม่รู้จักคำสั่งนี้" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
