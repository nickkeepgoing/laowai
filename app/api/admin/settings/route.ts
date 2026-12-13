/**
 * /api/admin/settings — GET ค่าปัจจุบัน · POST { contactUrl } ตั้งลิงก์ติดต่อทีมที่หน้าแรกและหน้า login
 * พิมพ์ได้ทั้ง @LINE ID, อีเมล, เบอร์โทร หรือลิงก์ https — ระบบแปลงให้เป็นลิงก์ที่กดได้เอง
 */

import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminApi } from "@/lib/admin";
import { adminSetContactUrl, getContactUrl, normalizeContact } from "@/lib/store";

export async function GET() {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  return NextResponse.json({ contactUrl: await getContactUrl() });
}

export async function POST(req: Request) {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;
  const body = await req.json().catch(() => ({}));
  const url = normalizeContact(String(body.contactUrl ?? ""));
  if (url === null) {
    return NextResponse.json(
      { error: "รูปแบบไม่ถูก ใส่ได้ทั้ง @LINE ID, อีเมล, เบอร์โทร หรือลิงก์ที่ขึ้นต้นด้วย https://" },
      { status: 400 }
    );
  }
  try {
    await adminSetContactUrl(admin, url);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
  // หน้าเหล่านี้อาจถูก cache ไว้ ต้องสั่งสร้างใหม่ให้ปุ่มเปลี่ยนทันที
  for (const p of ["/", "/login", "/privacy"]) revalidatePath(p);
  return NextResponse.json({ contactUrl: url });
}
