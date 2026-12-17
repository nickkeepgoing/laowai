/**
 * /api/admin/team — ทีมดูแลระบบ
 *
 * GET  → รายชื่อทีม + ลิงก์เชิญที่ยังใช้ได้ (ทุกคนในทีมดูได้)
 * POST → เฉพาะเจ้าของ:
 *   { action: "add", email, role? }      เพิ่มด้วยอีเมล
 *   { action: "role", email, role }      เปลี่ยนสิทธิ์
 *   { action: "remove", email }          เอาออก
 *   { action: "invite", role? }          สร้างลิงก์เชิญ ใช้ครั้งเดียว หมดอายุ 7 วัน
 *   { action: "revoke", id }             ยกเลิกลิงก์เชิญ
 *
 * ทำไมให้แค่เจ้าของจัดการได้: คนในทีมเห็นข้อมูลรวมของทุกครอบครัว
 * ถ้าใครก็เชิญต่อได้ รายชื่อทีมจะงอกเองโดยไม่มีใครรับผิดชอบ
 * ทุกการเปลี่ยนถูกบันทึกใน admin_access_log
 */

import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin";
import { ADMIN_EMAILS } from "@/lib/env";
import { hit } from "@/lib/rate-limit";
import {
  adminInviteCreate,
  adminInviteList,
  adminInviteRevoke,
  adminTeamAdd,
  adminTeamList,
  adminTeamRemove,
  adminTeamSetRole,
  isEmail,
  normalizeEmail,
} from "@/lib/store";
import type { AdminRole } from "@/lib/types";

const asRole = (v: unknown): AdminRole => (v === "owner" ? "owner" : "admin");
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET() {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  try {
    return NextResponse.json({
      owners: ADMIN_EMAILS,
      members: await adminTeamList(admin),
      invites: admin.owner ? await adminInviteList(admin) : [],
    });
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e), 500);
  }
}

export async function POST(req: Request) {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  if (!admin.owner) return bad("เฉพาะเจ้าของเท่านั้นที่จัดการทีมได้", 403);
  if (!hit(`team:${admin.email}`, 30, 10 * 60_000)) return bad("ทำบ่อยเกินไป ลองใหม่อีกสักครู่", 429);

  try {
    const body = await req.json().catch(() => ({}));

    if (body.action === "invite") {
      const token = await adminInviteCreate(admin, asRole(body.role));
      return NextResponse.json({ ok: true, url: `${new URL(req.url).origin}/invite/${token}` });
    }
    if (body.action === "revoke") {
      await adminInviteRevoke(admin, String(body.id ?? ""));
      return NextResponse.json({ ok: true });
    }

    const email = normalizeEmail(String(body.email ?? ""));
    if (!isEmail(email)) return bad("อีเมลไม่ถูกต้อง");
    // คนใน ADMIN_EMAILS เป็นเจ้าของถาวร แก้จากหน้าเว็บไม่ได้ จะได้มีทางกู้คืนเสมอ
    if (ADMIN_EMAILS.includes(email)) return bad("อีเมลนี้เป็นเจ้าของหลักของระบบ (ตั้งใน ADMIN_EMAILS) เปลี่ยนจากหน้านี้ไม่ได้");

    if (body.action === "add") {
      const r = await adminTeamAdd(admin, email, asRole(body.role));
      return NextResponse.json({ ok: true, exists: r === "exists" });
    }
    if (body.action === "role") {
      await adminTeamSetRole(admin, email, asRole(body.role), ADMIN_EMAILS);
      return NextResponse.json({ ok: true });
    }
    if (body.action === "remove") {
      await adminTeamRemove(admin, email, ADMIN_EMAILS);
      return NextResponse.json({ ok: true });
    }
    return bad("ไม่รู้จักคำสั่งนี้");
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // กฎของทีม (เหลือเจ้าของอย่างน้อย 1 คน / ไม่พบคน) เป็นความผิดของคำขอ ไม่ใช่ของเซิร์ฟเวอร์
    return bad(msg, /เจ้าของเหลือ|ไม่พบ/.test(msg) ? 400 : 500);
  }
}
