# ขึ้นเว็บจริงบน Cloudflare

เป้า: คนทั่วไปราว 300 คนใช้ได้โดยไม่ล่ม

## ทำก่อนเปิดให้คนนอกใช้ (ตามลำดับ)

1. **Supabase** — รัน [`supabase/schema.sql`](../supabase/schema.sql) ทั้งไฟล์จนจบ ส่วนท้าย (v9 ถึง v12) คือส่วนที่ปิดไม่ให้คนนอกอ่านชื่อและคำพูดของท่าน และตารางของรูปกับเล่มที่จัดเอง ถ้าหยุดกลางทางข้อมูลจะยังเปิดอยู่
2. **Supabase → Authentication → URL Configuration** — ใส่โดเมนจริงใน Site URL และเพิ่ม `https://โดเมน/auth/callback` ใน Redirect URLs
3. **Supabase → Authentication → SMTP** — ต่อบริการส่งอีเมลของตัวเอง **ข้อนี้ข้ามไม่ได้** ของที่แถมมาส่งได้ 2 ฉบับต่อชั่วโมง และ[ส่งถึงเฉพาะคนในทีมของโปรเจกต์](https://supabase.com/docs/guides/auth/auth-smtp) คนทั่วไปจะสมัครด้วยอีเมลไม่ได้และรีเซ็ตรหัสผ่านไม่ได้ (Google ใช้ได้ปกติ) · ปิดการติดตามลิงก์ (link tracking) ของบริการนั้นด้วย ไม่งั้นลิงก์จะเสีย
   - **Sign In / Providers → Email**: เปิด **Confirm email** ไว้เสมอ สิทธิ์แอดมินผูกกับอีเมล ถ้าปิดอยู่เว็บจะไม่รับสมัคร · ตั้ง Minimum password length เป็น 8
   - **Emails → Templates**: เปลี่ยนลิงก์สองแม่แบบนี้ (Confirm signup ให้เปลี่ยน**หลัง**ขึ้นโค้ดชุดที่มีรหัสผ่านแล้ว เว็บรุ่นก่อนหน้ายังอ่านลิงก์แบบใหม่ไม่ได้) ให้เปิดจากเครื่องหรือแอปอีเมลไหนก็ได้ (แบบเดิมต้องเปิดในเบราว์เซอร์เดียวกับที่ขอ)

   | แม่แบบ | หัวเรื่อง | เนื้อหา |
   |---|---|---|
   | Confirm signup | ยืนยันอีเมลของคุณ — เล่าไว้ | `<p>กดปุ่มนี้เพื่อเริ่มใช้เล่าไว้</p><p><a href="{{ .SiteURL }}/auth/callback?type=email&token_hash={{ .TokenHash }}">ยืนยันอีเมล</a></p><p>ถ้าคุณไม่ได้สมัคร ไม่ต้องทำอะไร</p>` |
   | Reset password | ตั้งรหัสผ่านใหม่ — เล่าไว้ | คัดลอกทั้งไฟล์ [`supabase/emails/reset-password.html`](../supabase/emails/reset-password.html) ใส่ได้ทุกเมื่อ |
4. **Gemini** — ใช้กุญแจแบบผูกบัตร และตั้งเพดานเงินต่อเดือนใน AI Studio
5. **Cloudflare** — สมัคร Workers Paid แพ็กเกจฟรีให้เวลาประมวลผล 10 มิลลิวินาทีต่อครั้ง ไม่พอสำหรับเว็บนี้

## ตั้งค่า

ค่าที่ต้องมี**ตอน build** (Cloudflare → Workers → Builds → Variables):

| ชื่อ | ค่า |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | โดเมนจริง ไม่มี `/` ปิดท้าย ใช้ใน QR ของหนังสือที่พิมพ์แล้ว ผิดแล้วแก้บนกระดาษไม่ได้ |

ค่าลับ**ตอนรัน** ใส่ทีละตัว ห้ามเขียนลงไฟล์ในโปรเจกต์:

```bash
npx wrangler login
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put ADMIN_EMAILS
```

`GEMINI_MODEL` ไม่ต้องใส่ก็ได้ (ค่าเริ่มต้น `gemini-3.5-flash-lite`)

## สั่งขึ้นเว็บ

```bash
npm run cf:preview   # ลองบนเครื่องด้วยตัวรันของ Cloudflare จริง
npm run cf:deploy    # ขึ้นเว็บ
```

ให้ Cloudflare build จาก GitHub ก็ได้: Build command `npm run cf:build` · Deploy command `npx opennextjs-cloudflare deploy`
แนะนำทางนี้ เพราะเครื่องมือ OpenNext ไม่รับประกันการ build บน Windows


## ลองก่อนเปิดจริง

- [ ] `npm run load -- https://โดเมน 300` จำลองคนเปิดเว็บ 300 คน ต้องล้ม 0
- [ ] ล็อกอินด้วย Google บน iPhone, Android และจากลิงก์ในแอป LINE
- [ ] สมัครด้วยอีเมลที่ไม่ได้อยู่ในทีม Supabase แล้วกดลิงก์ยืนยัน จากนั้นลองลืมรหัสผ่านจนตั้งรหัสใหม่ได้
- [ ] อัดเสียงจริงยาว 3 นาที จนได้หนังสือ แล้วสแกน QR จากอีกเครื่อง
- [ ] ใช้บัญชีที่สองเปิดลิงก์ `/interview/…` ของบัญชีแรก ต้องเปิดไม่ได้
- [ ] เปิด `/admin/health` ต้องไม่มีแถบเตือน

## จุดที่จะตันก่อน ถ้าคนใช้พร้อมกันมาก

| จุด | เกิดอะไร | ทางแก้ |
|---|---|---|
| โควตา Gemini ต่อนาที | ถอดเสียงไม่ผ่านชั่วคราว เสียงยังอยู่ในเครื่อง กดส่งใหม่ได้ | ดูเพดานจริงใน AI Studio แล้วขอเพิ่ม |
| Supabase แพ็กเกจฟรี | พื้นที่เสียง 1 GB, หยุดทำงานเมื่อไม่มีคนใช้ 1 สัปดาห์, ไม่มีสำรองข้อมูล | แพ็กเกจ Pro ก่อนรับครอบครัวจริง |
| ตัวนับกันยิงถี่ | นับแยกต่อเครื่องของ Cloudflare คนตั้งใจยิงได้มากกว่าที่กำหนด | เพิ่ม Rate limiting rule ที่ `/api/*` ในหน้า Cloudflare |
| ไฟล์เสียง | ใครมีลิงก์ไฟล์ตรง ๆ เปิดฟังได้ (ชื่อสุ่ม เดาไม่ได้) และยกเลิกลิงก์หนังสือไม่ได้ปิดไฟล์นั้น | ย้ายเป็นถังปิดพร้อมลิงก์หมดอายุ |
