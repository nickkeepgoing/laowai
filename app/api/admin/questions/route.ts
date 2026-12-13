/**
 * /api/admin/questions — แก้ชุดคำถาม (เฉพาะทีมงาน)
 *
 * GET  → รายการคำถามทั้งหมด รวมข้อที่ซ่อน
 * POST → { action: "save", id?, topic, text, hidden, sensitive }
 *        { action: "move", id, dir: -1 | 1 }
 */

import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin";
import { adminListBank, adminMoveQuestion, adminSaveQuestion, listTopics } from "@/lib/store";

export async function GET() {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  try {
    return NextResponse.json({ questions: await adminListBank(admin) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "move") {
      await adminMoveQuestion(admin, String(body.id ?? ""), body.dir === -1 ? -1 : 1);
      return NextResponse.json({ ok: true });
    }
    if (body.action === "save") {
      const text = String(body.text ?? "").trim().slice(0, 300);
      const topic = String(body.topic ?? "");
      if (!text) return NextResponse.json({ error: "พิมพ์คำถามก่อนบันทึก" }, { status: 400 });
      if (!(await listTopics()).some((t) => t.id === topic)) {
        return NextResponse.json({ error: "ไม่รู้จักหัวข้อนี้" }, { status: 400 });
      }
      await adminSaveQuestion(admin, {
        id: body.id ? String(body.id) : undefined,
        topic,
        text,
        hidden: body.hidden === true,
        sensitive: body.sensitive === true,
      });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "ไม่รู้จักคำสั่งนี้" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
