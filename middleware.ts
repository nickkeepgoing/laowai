import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * ต่ออายุการล็อกอิน — บัตรผ่านของ Supabase มีอายุราว 1 ชั่วโมง และหน้าเว็บฝั่ง server เขียน cookie เองไม่ได้
 * ถ้าไม่มีไฟล์นี้ ผู้ใช้จะหลุดกลางการสัมภาษณ์ และใบต่ออายุที่ใช้ไปแล้วจะใช้ซ้ำไม่ได้
 *
 * getSession() ยิงเน็ตเฉพาะตอนบัตรใกล้หมดอายุ · ที่นี่ไม่ได้ตัดสินสิทธิ์ใคร สิทธิ์ตรวจใน currentUser()
 */
export async function middleware(req: NextRequest) {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !req.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return NextResponse.next();

  let res = NextResponse.next({ request: req });
  const client = createServerClient(url.trim(), key.trim(), {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) req.cookies.set(name, value);
        res = NextResponse.next({ request: req });
        for (const { name, value, options } of list) res.cookies.set(name, value, options);
      },
    },
  });
  try {
    await client.auth.getSession();
  } catch (e) {
    // ระบบล็อกอินล่มชั่วคราว หน้าที่ไม่ต้องล็อกอินต้องยังเปิดได้
    console.error("[middleware]", e instanceof Error ? e.message : e);
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/|img/|demo/|auth/|.*\\.(?:ico|png|jpg|svg|mp3|txt|webmanifest)$).*)"],
};
