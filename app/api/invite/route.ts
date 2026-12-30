/**
 * POST /api/invite { token } — รับคำเชิญเข้าทีม
 *
 * ต้องเป็น POST จากปุ่มที่คนกดเอง ไม่ใช่แค่เปิดลิงก์:
 * LINE และแอปแชตอื่นเปิดลิงก์ล่วงหน้าเพื่อทำพรีวิว ถ้าเปิดแล้วรับเลย ลิงก์จะถูกใช้หมดโดยบอทของ LINE
 */

import { NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { acceptInvite } from "@/lib/store";
import { say } from "@/lib/guard";
import { hit } from "@/lib/rate-limit";

/** มีไว้ให้ชุดทดสอบตรวจว่าไม่ล็อกอินแล้วได้ 401 */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "ต้องเข้าสู่ระบบก่อน" }, { status: 401 });
  return NextResponse.json({ error: "ใช้ POST" }, { status: 405 });
}

export async function POST(req: Request) {
  const user = await currentUser();
  const email = user?.email?.toLowerCase();
  if (!email) return NextResponse.json({ error: "ต้องเข้าสู่ระบบก่อน" }, { status: 401 });
  // token สุ่ม 256 bit เดาไม่ได้อยู่แล้ว จำกัดไว้กันสคริปต์ยิงรัวใส่ฐานข้อมูล
  if (!hit(`invite:${email}`, 10, 10 * 60_000)) {
    return NextResponse.json({ error: "ลองบ่อยเกินไป รอสักครู่" }, { status: 429 });
  }
  const { token } = await req.json().catch(() => ({ token: "" }));
  try {
    const role = await acceptInvite(String(token ?? ""), email);
    if (role === "invalid") {
      return NextResponse.json({ error: "ลิงก์นี้ใช้ไม่ได้แล้ว (ถูกใช้ไปแล้ว หมดอายุ หรือถูกยกเลิก) ขอลิงก์ใหม่จากเจ้าของทีม" }, { status: 410 });
    }
    return NextResponse.json({ ok: true, role });
  } catch (e) {
    console.error("[/api/invite]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: say(e) }, { status: 500 });
  }
}
