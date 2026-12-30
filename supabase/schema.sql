-- เล่าไว้ (LaoWai) — Supabase schema
-- รันไฟล์นี้ใน Supabase Dashboard → SQL Editor → New query → Run
-- เจ้าของไฟล์: นิค (สาย Engine)

create extension if not exists "pgcrypto";

-- ผู้สูงอายุ 1 ท่าน = 1 session
create table if not exists sessions (
  id                uuid primary key default gen_random_uuid(),
  elder_name        text not null,
  relation          text not null default '',
  topic             text not null default '',
  -- เสียงที่ท่านพูดคำว่ายินยอมด้วยตัวเอง — null = ยังไม่ได้ขอ = ห้ามอัดต่อ
  consent_audio_url text,
  created_at        timestamptz not null default now(),
  -- ข้อมูล persona: mentor บอกว่า "พอเรามีหน้าลูกค้าชัด เลยรู้ว่าลูกค้าต้องการอะไร"
  -- เก็บจากผู้ใช้จริงตั้งแต่วันแรก ดีกว่าเดาใส่สไลด์
  region            text,   -- central | north | northeast | south
  visit_frequency   text    -- together | weekly | monthly | fewTimesAYear
);

-- เผื่อใครรัน schema เวอร์ชันก่อนหน้าไปแล้ว
alter table sessions add column if not exists region          text;
alter table sessions add column if not exists visit_frequency text;

-- 1 คำถาม 1 คำตอบ = 1 clip
create table if not exists clips (
  id             uuid primary key default gen_random_uuid(),
  session_id     uuid not null references sessions(id) on delete cascade,
  question       text not null,
  audio_url      text not null,
  duration_ms    integer not null default 0,
  transcript     text not null default '',
  -- Claim[] — quote ต้องเป็นถ้อยคำต้นฉบับคำต่อคำ ตรวจด้วย verifyClaim() ก่อนบันทึก
  claims         jsonb not null default '[]'::jsonb,
  next_questions jsonb not null default '[]'::jsonb,
  created_at     timestamptz not null default now()
);

-- 1 หัวข้อชีวิต = 1 บทในหนังสือ
create table if not exists chapters (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references sessions(id) on delete cascade,
  title        text not null,
  -- Paragraph[] — ทุกย่อหน้าต้องมี claimIds อย่างน้อย 1
  paragraphs   jsonb not null default '[]'::jsonb,
  approved     boolean not null default false,
  -- token สุ่มสำหรับ /book/[token] และ QR — เพิกถอนได้ด้วยการ update ค่าใหม่
  share_token  text not null unique default encode(gen_random_bytes(12), 'hex'),
  created_at   timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- corrections — Dialect Correction Flywheel
--
-- mentor แนะ 2 เรื่องที่จริง ๆ เป็นเรื่องเดียวกัน:
--   "เก็บตัวอย่างคลื่นเสียงต่อคำถิ่น"  +  "มนุษย์ต้องเป็นคนแก้"
-- ทุกครั้งที่ครอบครัวแก้คำที่ AI ถอดผิด เราได้ข้อมูล 1 คู่ฟรี
-- ยิ่งมีครอบครัวใช้มาก dataset ภาษาถิ่นยิ่งโต → คู่แข่งที่มาทีหลังไล่ไม่ทัน
-- นี่คือคำตอบของ "ผู้ชนะของตลาดคือคนที่อยู่ได้นานที่สุด"
--
-- ⚠️ ความเป็นส่วนตัวต้องมาพร้อมกัน ไม่ใช่ตามหลัง
-- proposal เราประกาศว่า "ไม่นำเสียงไปฝึกโมเดลโดยไม่มีความยินยอมแยกต่างหาก"
-- ฉะนั้นค่าตั้งต้นเก็บเฉพาะ asr_text → human_text + region
-- clip_id กับ span_start_ms เป็น null เว้นแต่ครอบครัวติ๊กยินยอมแยกที่หน้าตรวจ
-- ─────────────────────────────────────────────────────────────
create table if not exists corrections (
  id            uuid primary key default gen_random_uuid(),
  asr_text      text not null,            -- AI ถอดว่าอะไร
  human_text    text not null,            -- ครอบครัวแก้เป็นอะไร
  region        text,                     -- ภาคของผู้เล่า
  -- ผูกกลับไปที่เสียงได้เฉพาะเมื่อ opt-in (ปุ่มลืมจะลบตามด้วย on delete cascade)
  clip_id       uuid references clips(id) on delete cascade,
  span_start_ms integer,
  created_at    timestamptz not null default now()
);

create index if not exists corrections_region_idx on corrections(region);
create index if not exists corrections_clip_idx   on corrections(clip_id);

create index if not exists clips_session_idx    on clips(session_id);
create index if not exists chapters_session_idx on chapters(session_id);
create index if not exists chapters_token_idx   on chapters(share_token);

-- ─────────────────────────────────────────────────────────────
-- RLS
-- hackathon prototype: เปิดกว้างไว้ก่อนเพื่อความเร็วในการ build
-- ⚠️ ห้ามใส่ข้อมูลจริงของครอบครัวอื่นลงฐานนี้
-- ก่อนใช้จริงต้องเปลี่ยนเป็น policy ที่ผูกกับ family membership
-- ─────────────────────────────────────────────────────────────
alter table sessions    enable row level security;
alter table clips       enable row level security;
alter table chapters    enable row level security;
alter table corrections enable row level security;

drop policy if exists dev_all on sessions;
drop policy if exists dev_all on clips;
drop policy if exists dev_all on chapters;
drop policy if exists dev_all on corrections;

create policy dev_all on sessions    for all using (true) with check (true);
create policy dev_all on clips       for all using (true) with check (true);
create policy dev_all on chapters    for all using (true) with check (true);
create policy dev_all on corrections for all using (true) with check (true);

-- ⚠️ RLS policy อย่างเดียวไม่พอ ต้อง GRANT สิทธิ์ระดับตารางให้ role anon ด้วย
-- ไม่มีบรรทัดนี้จะได้ 401 permission denied for table sessions (เจอจริงตอนเทสต์)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on sessions    to anon, authenticated;
grant select, insert, update, delete on clips       to anon, authenticated;
grant select, insert, update, delete on chapters    to anon, authenticated;
grant select, insert, update, delete on corrections to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Storage bucket สำหรับไฟล์เสียง — สร้างจาก SQL ไปเลย ไม่ต้องกดใน Dashboard
--
-- bucket แบบ public ให้สิทธิ์ "อ่าน" สาธารณะเท่านั้น
-- การอัปโหลดยังต้องมี policy บน storage.objects ไม่งั้นจะอัปไม่ขึ้น
-- ─────────────────────────────────────────────────────────────
-- (ตอนนี้ถังเสียงเป็นถังปิดแล้ว ดูส่วน v13 · do nothing = รันไฟล์นี้ซ้ำแล้วไม่เผลอเปิดกลับเป็นสาธารณะ)
insert into storage.buckets (id, name, public)
values ('clips', 'clips', false)
on conflict (id) do nothing;

drop policy if exists clips_public_read on storage.objects;
drop policy if exists clips_anon_upload on storage.objects;

create policy clips_public_read on storage.objects
  for select using (bucket_id = 'clips');

create policy clips_anon_upload on storage.objects
  for insert with check (bucket_id = 'clips');

-- ปุ่มลืม: ลบคลิป แล้วย่อหน้าที่อ้าง claim ของคลิปนั้นต้องหายตามไปด้วย
-- (ทำใน /api/forget ฝั่ง app ไม่ใช่ใน SQL เพราะต้องแก้ jsonb ของ paragraphs)

-- ═════════════════════════════════════════════════════════════
-- v2: บัญชีผู้ใช้ (Supabase Auth)
--
-- ทำไมต้องมี: เรื่องเล่าของครอบครัวเป็นของครอบครัว
-- ก่อนหน้านี้ใครมี key ก็อ่านได้ทุกแถว ซึ่งขัดกับสิ่งที่เราพูดเรื่อง PDPA
-- ตอนนี้แต่ละ session ผูกกับบัญชี และแก้/ลบได้เฉพาะเจ้าของ
--
-- หมายเหตุ: SELECT ยังเปิดอยู่ เพราะ QR ในหนังสือต้องให้คนนอกสแกนฟังได้
-- ความปลอดภัยของลิงก์มาจาก share_token ที่เดาไม่ได้และเพิกถอนได้
-- (ข้อจำกัดนี้เขียนไว้ใน README หัวข้อ Current Limitations อย่างตรงไปตรงมา)
-- ═════════════════════════════════════════════════════════════

alter table sessions add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table chapters add column if not exists user_id uuid references auth.users(id) on delete cascade;

create index if not exists sessions_user_idx on sessions(user_id);
create index if not exists chapters_user_idx on chapters(user_id);

-- เขียนได้เฉพาะเจ้าของ (หรือแถวที่ยังไม่มีเจ้าของ = สร้างตอนยังไม่ล็อกอิน)
drop policy if exists dev_all on sessions;
drop policy if exists read_all on sessions;
drop policy if exists insert_own on sessions;
drop policy if exists update_own on sessions;
drop policy if exists delete_own on sessions;
drop policy if exists dev_all on chapters;
drop policy if exists read_all on chapters;
drop policy if exists insert_own on chapters;
drop policy if exists update_own on chapters;
drop policy if exists delete_own on chapters;

create policy read_all   on sessions for select using (true);
create policy insert_own on sessions for insert with check (user_id is null or auth.uid() = user_id);
create policy update_own on sessions for update using (user_id is null or auth.uid() = user_id);
create policy delete_own on sessions for delete using (user_id is null or auth.uid() = user_id);

create policy read_all   on chapters for select using (true);
create policy insert_own on chapters for insert with check (user_id is null or auth.uid() = user_id);
create policy update_own on chapters for update using (user_id is null or auth.uid() = user_id);
create policy delete_own on chapters for delete using (user_id is null or auth.uid() = user_id);

-- ═════════════════════════════════════════════════════════════
-- v3: admin + analytics
--
-- ทำไมต้องมี: หน้า /admin มีไว้เปลี่ยน "การใช้งานจริง" ให้เป็น "การตัดสินใจ"
--   จะแก้ UX ตรงไหน · จะปรับ prompt อย่างไร · คำถามข้อไหนอ่อน · ข้อมูลไหนเอาไปฝึก AI ภาษาถิ่นได้
-- ก่อนหน้านี้แอปไม่ได้บันทึกอะไรพวกนี้เลย ทุกอย่างในส่วนนี้จึงเป็นของใหม่
--
-- หลักความเป็นส่วนตัวที่ยึดทั้งส่วน:
--   - ตารางใหม่ทุกตาราง "อ่านไม่ได้" จาก anon/authenticated
--     อ่านได้เฉพาะโค้ดฝั่ง server ของหน้าแอดมินที่ใช้ service role key เท่านั้น
--   - ตารางที่แอปต้องเขียน (events, feedback ฯลฯ) เปิดให้ "เพิ่มแถว" อย่างเดียว
--     เพื่อให้การบันทึกทำงานได้โดยไม่ต้องเอา service role key ไปใช้ในทุก route
--   - ไม่มีตารางไหนเก็บชื่อผู้สูงอายุ ความสัมพันธ์ หรือเสียง
--
-- รันซ้ำได้ (if not exists / drop policy if exists) เหมือนส่วนก่อนหน้า
-- ═════════════════════════════════════════════════════════════

-- ── ความยินยอม 2 ข้อที่แยกจากเสียงยินยอม ──
-- เสียงยินยอมเดิม = ยอมให้อัดและทำหนังสือ (ยังบังคับเหมือนเดิม)
-- research_consent = ยอมให้ทีมวิจัยอ่านเนื้อหาจริง (บทถอดเสียง ย่อหน้า) ได้
-- audio_training_consent = ยอมให้ผูกคู่คำถิ่นกลับไปที่เสียงเพื่อฝึก AI
-- แยกกันเพราะคนที่ยอมข้อหนึ่งไม่จำเป็นต้องยอมอีกข้อ และค่าเริ่มต้นต้องเป็น "ไม่ยอม"
alter table sessions add column if not exists research_consent       boolean not null default false;
alter table sessions add column if not exists audio_training_consent boolean not null default false;
-- เก็บว่ายอมตามข้อความฉบับไหน เผื่อวันหน้าเราแก้ถ้อยคำ จะได้รู้ว่าใครยอมอะไรไว้
alter table sessions add column if not exists consent_version        text;

-- ── สถานะการตรวจคู่คำถิ่น ──
-- ครอบครัวแก้ผิดก็ได้ (พิมพ์ผิด แก้ทั้งประโยค) ก่อนเอาไปฝึก AI ต้องมีคนในทีมกดรับก่อน
alter table corrections add column if not exists status      text not null default 'pending';
alter table corrections add column if not exists reviewed_by text;
alter table corrections add column if not exists reviewed_at timestamptz;
alter table corrections drop constraint if exists corrections_status_chk;
alter table corrections add constraint corrections_status_chk
  check (status in ('pending', 'accepted', 'rejected'));
create index if not exists corrections_status_idx on corrections(status);

-- ── events: สิ่งที่เกิดขึ้นในแอป ไม่มีข้อมูลส่วนตัว ──
-- ใช้วัด funnel (เริ่ม → ยินยอม → อัด → เรียบเรียง → ยืนยัน → เปิดอ่าน)
-- และคุณภาพ AI (เวลา โมเดล ความล้มเหลว จำนวน token) แยกเป็นรายสัปดาห์
-- ⚠️ meta ห้ามใส่ข้อความที่ผู้ใช้พิมพ์หรือพูด เก็บได้แค่ตัวเลขและรหัส
-- ไม่ผูก foreign key กับ sessions โดยตั้งใจ: ปุ่มลืมลบ session แล้ว ตัวเลขสถิติยังต้องอยู่
create table if not exists events (
  id         uuid primary key default gen_random_uuid(),
  type       text not null,
  session_id uuid,
  region     text,
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists events_type_time_idx on events(type, created_at);
create index if not exists events_session_idx   on events(session_id);

-- ── paragraph_edits: ครอบครัวแก้ย่อหน้าที่ AI เขียนอย่างไร ──
-- นี่คือสัญญาณที่ดีที่สุดว่า prompt เรียบเรียงควรปรับตรงไหน
-- เก็บข้อความเฉพาะ session ที่ยอมให้วิจัย ที่เหลือเก็บแค่ขนาดของการแก้
create table if not exists paragraph_edits (
  id            uuid primary key default gen_random_uuid(),
  chapter_id    uuid,
  paragraph_id  text not null,
  -- ข้อความก่อนการแก้ครั้งนี้ — การแก้ครั้งแรกของย่อหน้าคือข้อความจาก AI
  ai_text       text,
  final_text    text,
  edit_distance integer not null default 0,
  len_delta     integer not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists paragraph_edits_chapter_idx on paragraph_edits(chapter_id);

-- ── deletion_log: หลักฐานว่า "ลบจริง" ตาม PDPA ──
-- เก็บแค่จำนวนของที่ถูกลบ ห้ามเก็บเนื้อหาที่ถูกลบ ไม่งั้นก็ไม่ได้ลบจริง
create table if not exists deletion_log (
  id                  uuid primary key default gen_random_uuid(),
  session_id          uuid,
  user_id             uuid,
  clips_removed       integer not null default 0,
  claims_removed      integer not null default 0,
  paragraphs_removed  integer not null default 0,
  corrections_removed integer not null default 0,
  created_at          timestamptz not null default now()
);

-- ── feedback: กล่อง "อยากให้ปรับปรุงอะไร" ──
create table if not exists feedback (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid,
  rating     integer check (rating between 1 and 5),
  text       text not null default '',
  page       text not null default '',
  read       boolean not null default false,
  created_at timestamptz not null default now()
);

-- ── admin_access_log: ใครในทีมเปิดดูเนื้อหาจริงของครอบครัวไหน ──
-- เปิดได้เฉพาะ session ที่ยอมให้วิจัย และทุกครั้งต้องทิ้งร่องรอยไว้ตรวจย้อนได้
create table if not exists admin_access_log (
  id          uuid primary key default gen_random_uuid(),
  admin_email text not null,
  session_id  uuid,
  viewed      text not null,
  created_at  timestamptz not null default now()
);

-- ── question_bank: ชุดคำถามที่ทีมงานแก้เองได้โดยไม่ต้องแก้โค้ด ──
-- id เป็น text ("childhood-1") เพื่อให้สถิติของคำถามตรงกันทั้งโหมด memory และ Supabase
create table if not exists question_bank (
  id          text primary key default encode(gen_random_bytes(6), 'hex'),
  topic       text not null,
  text        text not null,
  sort_order  integer not null default 0,
  hidden      boolean not null default false,
  sensitive   boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists question_bank_topic_idx on question_bank(topic, sort_order);

-- ข้อมูลตั้งต้นจาก data/questions.json (on conflict = รันซ้ำแล้วไม่ทับที่ทีมแก้ไว้)
insert into question_bank (id, topic, text, sort_order, sensitive)
select t->>'id' || '-' || q.ord, t->>'id', q.val->>'text', q.ord::int,
       coalesce((q.val->>'sensitive')::boolean, false)
from jsonb_array_elements($json$
[
 {
  "id": "childhood",
  "title": "วัยเด็ก",
  "icon": "🏡",
  "description": "บ้านเกิด ครอบครัว และวันที่ยังเป็นเด็ก",
  "questions": [
   {
    "text": "บ้านตอนเด็ก ๆ อยู่แถวไหนคะ หน้าตาบ้านเป็นยังไง"
   },
   {
    "text": "พ่อกับแม่ทำงานอะไรคะ"
   },
   {
    "text": "มีพี่น้องกี่คน เป็นคนที่เท่าไหร่คะ"
   },
   {
    "text": "ตอนเด็ก ๆ ตื่นมาทำอะไรเป็นอย่างแรกคะ"
   },
   {
    "text": "เล่นอะไรกับเพื่อนบ้างคะ จำชื่อเพื่อนได้ไหม"
   },
   {
    "text": "ไปโรงเรียนยังไงคะ ไกลไหม"
   },
   {
    "text": "มีเรื่องไหนตอนเด็กที่ยังจำได้ชัดจนถึงทุกวันนี้ไหมคะ"
   },
   {
    "text": "มีเรื่องที่โดนดุแล้วยังจำได้ไหมคะ"
   }
  ]
 },
 {
  "id": "work",
  "title": "การทำงาน",
  "icon": "🛠️",
  "description": "งานแรก ความภูมิใจ และวันที่ยากที่สุด",
  "questions": [
   {
    "text": "งานแรกในชีวิตคืองานอะไรคะ"
   },
   {
    "text": "ได้เงินเดือนแรกเท่าไหร่ เอาไปทำอะไรคะ"
   },
   {
    "text": "วันทำงานปกติของตอนนั้นเป็นยังไงคะ ตั้งแต่เช้าถึงเย็น"
   },
   {
    "text": "งานที่ภูมิใจที่สุดคืออะไรคะ"
   },
   {
    "text": "เคยเจอช่วงที่ลำบากที่สุดตอนไหนคะ ผ่านมาได้ยังไง"
   },
   {
    "text": "มีใครที่สอนงานแล้วยังจำได้จนทุกวันนี้ไหมคะ"
   },
   {
    "text": "ถ้าย้อนกลับไปได้ อยากทำงานอะไรคะ"
   }
  ]
 },
 {
  "id": "love",
  "title": "ความรัก",
  "icon": "💞",
  "description": "การพบกัน การสร้างครอบครัว",
  "questions": [
   {
    "text": "เจอกับคุณตา/คุณยายครั้งแรกที่ไหนคะ"
   },
   {
    "text": "ตอนนั้นเขาเป็นคนยังไงคะ"
   },
   {
    "text": "ใครจีบใครก่อนคะ"
   },
   {
    "text": "วันแต่งงานเป็นยังไงคะ ใครมาบ้าง"
   },
   {
    "text": "มีเรื่องที่ทะเลาะกันแล้วตอนนี้นึกถึงทีไรก็ขำไหมคะ"
   },
   {
    "text": "พอมีลูกคนแรก รู้สึกยังไงคะ"
   },
   {
    "text": "สิ่งที่ทำให้อยู่ด้วยกันมาได้นานคืออะไรคะ",
    "sensitive": true
   }
  ]
 },
 {
  "id": "recipe",
  "title": "สูตรอาหารและภูมิปัญญา",
  "icon": "🍲",
  "description": "สิ่งที่ทำเป็นแต่ไม่เคยมีใครจดไว้",
  "questions": [
   {
    "text": "อาหารจานไหนที่คนในบ้านชอบให้ทำที่สุดคะ"
   },
   {
    "text": "สูตรทำยังไงคะ เริ่มจากอะไรก่อน"
   },
   {
    "text": "เคล็ดลับที่คนอื่นทำแล้วไม่เหมือนคืออะไรคะ"
   },
   {
    "text": "เรียนทำจากใครคะ"
   },
   {
    "text": "มีของกินที่ทำเฉพาะเทศกาลไหมคะ"
   },
   {
    "text": "มีวิธีรักษาโรคหรือสมุนไพรที่ใช้กันในบ้านไหมคะ"
   },
   {
    "text": "มีอะไรที่อยากสอนหลานทำให้เป็นก่อนไหมคะ"
   }
  ]
 },
 {
  "id": "wisdom",
  "title": "คำสอน",
  "icon": "🕯️",
  "description": "สิ่งที่อยากให้หลานจำไว้",
  "questions": [
   {
    "text": "เรื่องไหนในชีวิตที่ภูมิใจที่สุดคะ"
   },
   {
    "text": "เคยเสียใจกับอะไรมากที่สุดคะ",
    "sensitive": true
   },
   {
    "text": "ถ้าให้เลือกช่วงที่มีความสุขที่สุดในชีวิต จะเลือกช่วงไหนคะ"
   },
   {
    "text": "มีคำสอนของพ่อแม่ที่ยังใช้มาจนทุกวันนี้ไหมคะ"
   },
   {
    "text": "อยากให้หลานจำอะไรเกี่ยวกับตัวเองมากที่สุดคะ"
   },
   {
    "text": "อยากฝากอะไรถึงหลานไหมคะ"
   }
  ]
 }
]
$json$::jsonb) as t,
     jsonb_array_elements(t->'questions') with ordinality as q(val, ord)
on conflict (id) do nothing;

-- ── RLS ของตารางใหม่ ──
alter table events           enable row level security;
alter table paragraph_edits  enable row level security;
alter table deletion_log     enable row level security;
alter table feedback         enable row level security;
alter table admin_access_log enable row level security;
alter table question_bank    enable row level security;

drop policy if exists insert_only on events;
drop policy if exists insert_only on paragraph_edits;
drop policy if exists insert_only on deletion_log;
drop policy if exists insert_only on feedback;
drop policy if exists read_visible on question_bank;

-- เพิ่มแถวได้ แต่ไม่มี policy select → anon/authenticated อ่านไม่ได้แม้แต่แถวเดียว
create policy insert_only on events          for insert with check (true);
create policy insert_only on paragraph_edits for insert with check (true);
create policy insert_only on deletion_log    for insert with check (true);
create policy insert_only on feedback        for insert with check (true);
-- แอปต้องอ่านชุดคำถามมาแสดง แต่เห็นเฉพาะข้อที่ไม่ได้ซ่อน
create policy read_visible on question_bank  for select using (hidden = false);
-- admin_access_log ไม่มี policy เลย → เขียน/อ่านได้เฉพาะ service role

revoke all on events, paragraph_edits, deletion_log, feedback, admin_access_log, question_bank
  from anon, authenticated;
grant insert on events, paragraph_edits, deletion_log, feedback to anon, authenticated;
grant select on question_bank to anon, authenticated;


-- ═══════════════════════════════════════════════════════════════
-- v4: ทีมดูแลระบบ (เชิญจากหน้า /admin/team)
-- เจ้าของระบบยังอยู่ใน ADMIN_EMAILS บน Vercel เสมอ ตารางนี้เก็บเฉพาะคนที่ถูกเชิญเพิ่ม
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม
-- ═══════════════════════════════════════════════════════════════
create table if not exists admin_members (
  email      text primary key check (email = lower(email)),
  added_by   text not null,
  created_at timestamptz not null default now()
);
alter table admin_members enable row level security;
-- ไม่มี policy เลย → อ่าน/เขียนได้เฉพาะ service role (ใครรู้รายชื่อทีมก็รู้ว่าควรหลอกใคร)
revoke all on admin_members from anon, authenticated;


-- ═══════════════════════════════════════════════════════════════
-- v5: ยินยอมแบบลายลักษณ์อักษร + จังหวัดบ้านเกิด
-- บางบ้านท่านไม่สะดวกอัดเสียง (เสียงเบา ไม่ชอบอัด) จึงให้เลือกยืนยันเป็นข้อความแทนได้
-- เก็บข้อความที่อ่านให้ท่านฟังจริงไว้ด้วย เพราะประโยคเปลี่ยนตามชื่อท่านและคำแทนตัวของคนถาม
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม
-- ═══════════════════════════════════════════════════════════════
alter table sessions add column if not exists consent_method text;
alter table sessions add column if not exists consent_text   text;
alter table sessions add column if not exists province       text;
alter table sessions drop constraint if exists sessions_consent_method_chk;
alter table sessions add constraint sessions_consent_method_chk
  check (consent_method is null or consent_method in ('voice', 'written'));
-- ต้องมีความยินยอมอย่างใดอย่างหนึ่งเสมอ: เสียง หรือข้อความที่ยืนยันแล้ว (not valid = ไม่ไล่ตรวจแถวเก่า)
alter table sessions drop constraint if exists sessions_has_consent_chk;
alter table sessions add constraint sessions_has_consent_chk
  check (consent_audio_url is not null or (consent_method = 'written' and consent_text is not null)) not valid;


-- ═══════════════════════════════════════════════════════════════
-- v6: ตั้งค่าเว็บที่แอดมินแก้จากหน้า /admin/settings (เช่น ลิงก์ติดต่อทีม)
-- ไม่ต้องเข้า Vercel แล้ว redeploy ทุกครั้งที่เปลี่ยน LINE หรืออีเมล
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม
-- ═══════════════════════════════════════════════════════════════
create table if not exists site_settings (
  key        text primary key,
  value      text not null,
  updated_by text,
  updated_at timestamptz not null default now()
);
alter table site_settings enable row level security;
-- ไม่มี policy → อ่าน/เขียนได้เฉพาะ service role (หน้าเว็บอ่านผ่าน server แล้วส่งแค่ค่าที่ต้องใช้)
revoke all on site_settings from anon, authenticated;


-- ═══════════════════════════════════════════════════════════════
-- v7: สิทธิ์ในทีม (เจ้าของ/แอดมิน) + ลิงก์เชิญ + ที่เก็บรูปโปรไฟล์
-- เจ้าของเพิ่มเจ้าของคนอื่นได้จากหน้าเว็บ ไม่ต้องแก้ ADMIN_EMAILS บน Vercel อีก
-- (ADMIN_EMAILS ยังใช้ได้ เป็นทางสำรองตอนตั้งระบบครั้งแรกหรือกู้คืน)
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม
-- ═══════════════════════════════════════════════════════════════
alter table admin_members add column if not exists role text not null default 'admin';
alter table admin_members drop constraint if exists admin_members_role_chk;
alter table admin_members add constraint admin_members_role_chk check (role in ('owner', 'admin'));

-- เก็บแค่ sha256 ของ token — ตัวลิงก์จริงอยู่ในแชตของคนที่ได้รับเท่านั้น
create table if not exists admin_invites (
  id          uuid primary key default gen_random_uuid(),
  token_hash  text not null unique,
  role        text not null check (role in ('owner', 'admin')),
  created_by  text not null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz,
  used_by     text
);
alter table admin_invites enable row level security;
-- ไม่มี policy → อ่าน/เขียนได้เฉพาะ service role บนเซิร์ฟเวอร์
revoke all on admin_invites from anon, authenticated;

-- รูปโปรไฟล์: อ่านได้สาธารณะ (แสดงในเมนู) แต่ไม่มี policy ให้เขียน
-- → อัปโหลดได้ทางเซิร์ฟเวอร์ (service role) เท่านั้น ซึ่งตรวจชนิดไฟล์และขนาดก่อนแล้ว
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

-- คำถามหัวข้อใหม่ 6 หัวข้อ (การเรียน เพื่อน ประเพณี บ้านเมืองสมัยก่อน การเลี้ยงลูก ความฝัน)
-- on conflict do nothing → รันซ้ำได้ และไม่ทับคำถามที่ทีมงานแก้ไว้แล้ว
insert into question_bank (id, topic, text, sort_order, sensitive)
select t->>'id' || '-' || q.ord, t->>'id', q.val->>'text', q.ord::int,
       coalesce((q.val->>'sensitive')::boolean, false)
from jsonb_array_elements($json$
[
 {
  "id": "school",
  "title": "การเรียน",
  "icon": "📚",
  "description": "โรงเรียน ครู และเพื่อนร่วมห้อง",
  "questions": [
   {
    "text": "เรียนจบชั้นไหนคะ โรงเรียนชื่ออะไร"
   },
   {
    "text": "ครูคนไหนที่ยังจำได้จนทุกวันนี้คะ เพราะอะไร"
   },
   {
    "text": "สมัยนั้นในห้องเรียนเป็นยังไงคะ ใช้อะไรเขียน"
   },
   {
    "text": "วิชาไหนชอบที่สุด วิชาไหนกลัวที่สุดคะ"
   },
   {
    "text": "มีเรื่องซนที่โรงเรียนแล้วยังจำได้ไหมคะ"
   },
   {
    "text": "ถ้าได้เรียนต่อ อยากเรียนอะไรคะ",
    "sensitive": true
   }
  ]
 },
 {
  "id": "friends",
  "title": "เพื่อนและความสนุก",
  "icon": "🎶",
  "description": "เพลง หนัง งานวัด และเพื่อนสนิท",
  "questions": [
   {
    "text": "เพื่อนสนิทที่สุดตอนหนุ่มสาวชื่ออะไรคะ เป็นคนยังไง"
   },
   {
    "text": "สมัยก่อนไปเที่ยวที่ไหนกันคะ"
   },
   {
    "text": "เพลงที่ชอบร้องหรือชอบฟังที่สุดคือเพลงอะไรคะ"
   },
   {
    "text": "เคยไปดูหนังกลางแปลงหรือลิเกไหมคะ ไปกับใคร"
   },
   {
    "text": "งานวัดหรืองานบุญที่สนุกที่สุดที่เคยไปคืองานไหนคะ"
   },
   {
    "text": "ตอนนี้ยังติดต่อกับเพื่อนเก่าคนไหนอยู่ไหมคะ"
   }
  ]
 },
 {
  "id": "festival",
  "title": "เทศกาลและประเพณี",
  "icon": "🪔",
  "description": "สงกรานต์ ลอยกระทง งานบุญของบ้านเรา",
  "questions": [
   {
    "text": "สงกรานต์สมัยก่อนที่บ้านทำอะไรกันบ้างคะ"
   },
   {
    "text": "มีประเพณีของบ้านเกิดที่ที่อื่นไม่มีไหมคะ"
   },
   {
    "text": "งานบุญประจำปีของหมู่บ้านคืองานอะไรคะ ทุกคนช่วยกันทำอะไร"
   },
   {
    "text": "ตรุษจีน สารทไทย หรือวันพระ ที่บ้านทำอะไรเป็นพิเศษไหมคะ"
   },
   {
    "text": "มีความเชื่อหรือข้อห้ามที่ผู้ใหญ่สอนไว้ไหมคะ"
   },
   {
    "text": "อยากให้หลานรักษาประเพณีไหนไว้ที่สุดคะ"
   }
  ]
 },
 {
  "id": "olddays",
  "title": "บ้านเมืองสมัยก่อน",
  "icon": "📻",
  "description": "ราคาของ การเดินทาง และเหตุการณ์ที่จำได้",
  "questions": [
   {
    "text": "สมัยก่อนก๋วยเตี๋ยวชามละเท่าไหร่คะ ของอะไรที่เคยถูกมาก"
   },
   {
    "text": "เดินทางไปไหนมาไหนกันยังไงคะ"
   },
   {
    "text": "บ้านได้ใช้ไฟฟ้า ทีวี หรือโทรศัพท์ครั้งแรกเมื่อไหร่คะ ตื่นเต้นไหม"
   },
   {
    "text": "ข่าวหรือเหตุการณ์ใหญ่ที่ยังจำได้คืออะไรคะ ตอนนั้นอยู่ที่ไหน"
   },
   {
    "text": "บ้านเกิดตอนนี้กับตอนเด็กต่างกันยังไงคะ"
   },
   {
    "text": "มีอะไรของสมัยก่อนที่อยากให้กลับมาไหมคะ"
   }
  ]
 },
 {
  "id": "parenting",
  "title": "การเลี้ยงลูก",
  "icon": "👶",
  "description": "ตอนลูกยังเล็ก และเรื่องที่หลานไม่เคยรู้",
  "questions": [
   {
    "text": "ตอนพ่อหรือแม่ของหลานยังเด็ก เป็นเด็กแบบไหนคะ"
   },
   {
    "text": "ลูกคนไหนซนที่สุดคะ มีเรื่องอะไรเล่าให้ฟังได้บ้าง"
   },
   {
    "text": "สมัยนั้นเลี้ยงลูกกันยังไงคะ ใครช่วยเลี้ยง"
   },
   {
    "text": "มีช่วงไหนที่เลี้ยงลูกแล้วเหนื่อยที่สุดคะ ผ่านมาได้ยังไง",
    "sensitive": true
   },
   {
    "text": "ตอนลูกเรียนจบหรือแต่งงาน รู้สึกยังไงคะ"
   },
   {
    "text": "มีอะไรที่อยากบอกพ่อแม่ของหลานแต่ยังไม่เคยพูดไหมคะ",
    "sensitive": true
   }
  ]
 },
 {
  "id": "dreams",
  "title": "ความฝันและความภูมิใจ",
  "icon": "⭐",
  "description": "สิ่งที่อยากทำ และสิ่งที่ทำสำเร็จแล้ว",
  "questions": [
   {
    "text": "ตอนเป็นหนุ่มสาว ฝันอยากเป็นอะไรคะ"
   },
   {
    "text": "มีความฝันไหนที่ทำได้จริงแล้วบ้างคะ"
   },
   {
    "text": "มีอะไรที่ยังอยากทำ หรืออยากไปอีกไหมคะ"
   },
   {
    "text": "ถ้าให้คนอื่นพูดถึงตัวเองหนึ่งประโยค อยากให้เขาพูดว่าอะไรคะ"
   },
   {
    "text": "เรื่องไหนที่คนอื่นอาจไม่รู้ แต่ภูมิใจในตัวเองมากคะ"
   },
   {
    "text": "ถ้าเขียนหนังสือของชีวิตตัวเอง อยากตั้งชื่อว่าอะไรคะ"
   }
  ]
 }
]
$json$::jsonb) as t,
     jsonb_array_elements(t->'questions') with ordinality as q(val, ord)
on conflict (id) do nothing;


-- ═══════════════════════════════════════════════════════════════
-- v8: ปิดช่องแก้/ลบคลิปของบ้านอื่น
-- ของเดิม clips และ corrections ยังใช้ policy dev_all (ทำอะไรก็ได้) ตั้งแต่ช่วงทดลอง
-- ใครมี anon key (ซึ่งอยู่ในหน้าเว็บ ใครก็เปิดดูได้) จึงลบหรือแก้คลิปของทุกบ้านได้ตรง ๆ ผ่าน REST
-- ตอนนี้: เขียนได้เฉพาะเจ้าของ session นั้น (หรือ session ที่ยังไม่มีเจ้าของ = สร้างตอนยังไม่ล็อกอิน)
-- อ่านยังเปิดอยู่ เพราะ QR ในหนังสือต้องให้คนนอกฟังได้ — ดูหมายเหตุท้ายส่วน
-- รันซ้ำได้
-- ═══════════════════════════════════════════════════════════════
create or replace function owns_session(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from sessions s where s.id = sid and (s.user_id is null or s.user_id = auth.uid()));
$$;

drop policy if exists dev_all     on clips;
drop policy if exists read_all    on clips;
drop policy if exists insert_own  on clips;
drop policy if exists update_own  on clips;
drop policy if exists delete_own  on clips;
create policy read_all   on clips for select using (true);
create policy insert_own on clips for insert with check (owns_session(session_id));
create policy update_own on clips for update using (owns_session(session_id));
create policy delete_own on clips for delete using (owns_session(session_id));

drop policy if exists dev_all     on corrections;
drop policy if exists read_all    on corrections;
drop policy if exists insert_any  on corrections;
drop policy if exists update_own  on corrections;
drop policy if exists delete_own  on corrections;
create policy read_all   on corrections for select using (true);
-- คู่คำถิ่นที่ไม่ได้ผูกคลิป (ไม่ได้ยอมให้ใช้เสียง) ไม่มีเจ้าของให้ตรวจ จึงเพิ่มได้อย่างเดียว แก้/ลบไม่ได้
create policy insert_any on corrections for insert
  with check (clip_id is null or owns_session((select c.session_id from clips c where c.id = clip_id)));
create policy update_own on corrections for update
  using (clip_id is not null and owns_session((select c.session_id from clips c where c.id = clip_id)));
create policy delete_own on corrections for delete
  using (clip_id is not null and owns_session((select c.session_id from clips c where c.id = clip_id)));

-- ถังเสียง: รับเฉพาะไฟล์เสียง ไม่เกิน 50 MB (เดิมอัปโหลดไฟล์อะไรก็ได้ ขนาดเท่าไรก็ได้)
update storage.buckets
   set file_size_limit = 52428800, allowed_mime_types = array['audio/*']
 where id = 'clips';

-- ⚠️ ยังค้าง: sessions/clips/chapters ยัง "อ่าน" ได้ทุกแถวด้วย anon key (ชื่อผู้สูงอายุ บทถอดเสียง ลิงก์เสียง)
-- ทางแก้ที่ถูกคือให้หน้า /book และ /clip อ่านผ่านเซิร์ฟเวอร์ด้วย share_token แล้วปิด select ของ anon


-- ═══════════════════════════════════════════════════════════════
-- v9: ปิดข้อมูลครอบครัวจาก anon key ทั้งหมด (อ่านด้วย)
-- ก่อนหน้า: ใครเปิดหน้าเว็บก็ได้ anon key แล้วอ่านชื่อผู้สูงอายุ บทถอดเสียง และลิงก์เสียงของทุกบ้านได้ผ่าน REST
-- ตอนนี้: เซิร์ฟเวอร์อ่าน/เขียนด้วย service role และตรวจความเป็นเจ้าของในโค้ด (lib/store.ts)
--   หน้า /book และ /clip อ่านผ่านเซิร์ฟเวอร์ด้วย share_token ที่เดาไม่ได้
-- ⚠️ ต้องตั้ง SUPABASE_SERVICE_ROLE_KEY บน Vercel ก่อนรันส่วนนี้ ไม่งั้นแอปอ่านข้อมูลไม่ได้
-- รันซ้ำได้
-- ═══════════════════════════════════════════════════════════════
revoke all on sessions, clips, chapters, corrections from anon, authenticated;
-- RLS ยังเปิดไว้และไม่มี policy ให้ anon/authenticated = ปิดสองชั้น เผื่อวันหน้ามีใคร grant กลับโดยไม่ตั้งใจ
drop policy if exists read_all   on sessions;
drop policy if exists insert_own on sessions;
drop policy if exists update_own on sessions;
drop policy if exists delete_own on sessions;
drop policy if exists read_all   on chapters;
drop policy if exists insert_own on chapters;
drop policy if exists update_own on chapters;
drop policy if exists delete_own on chapters;
drop policy if exists read_all   on clips;
drop policy if exists insert_own on clips;
drop policy if exists update_own on clips;
drop policy if exists delete_own on clips;
drop policy if exists read_all   on corrections;
drop policy if exists insert_any on corrections;
drop policy if exists update_own on corrections;
drop policy if exists delete_own on corrections;
alter table sessions    enable row level security;
alter table clips       enable row level security;
alter table chapters    enable row level security;
alter table corrections enable row level security;

-- ถังเสียง: ยังเปิดฟังได้ด้วยลิงก์ตรง (QR ในหนังสือต้องใช้) แต่
--   ห้าม "ไล่ดูรายชื่อไฟล์" (policy select เดิมทำให้ list ไฟล์ทั้งถังได้)
--   ห้ามอัปโหลดตรงจาก anon — อัปผ่านเซิร์ฟเวอร์เท่านั้น
drop policy if exists clips_public_read on storage.objects;
drop policy if exists clips_anon_upload on storage.objects;


-- ═══════════════════════════════════════════════════════════════
-- v10: เอกสารยินยอมพร้อมลายเซ็น/รูปถ่าย + เรื่องที่ครอบครัวตั้งเอง
--
-- consent_records: หนึ่งแถวต่อการเซ็นหนึ่งครั้ง เก็บข้อความฉบับเต็มที่ผู้เล่าเห็น ลายเซ็น รูป และเวลา
--   แยกตารางจาก sessions เพราะวันหน้าเอกสารมีฉบับใหม่ ผู้เล่าคนเดิมเซ็นซ้ำได้โดยฉบับเก่าไม่หาย
-- clips.topic: ชื่อเรื่องที่คุยตอนอัด เดิมต้องเดาจากข้อความคำถาม จึงตั้งเรื่องเองไม่ได้
-- ⚠️ ต้องรันก่อนขึ้นโค้ดชุดนี้ ไม่งั้นเริ่มผู้เล่าคนใหม่และส่งเสียงไม่ได้
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม
-- ═══════════════════════════════════════════════════════════════
create table if not exists consent_records (
  id             uuid primary key default gen_random_uuid(),
  session_id     uuid not null references sessions(id) on delete cascade,
  signer_name    text not null,
  version        text not null,
  document       text not null,
  signature_path text,
  photo_path     text,
  created_at     timestamptz not null default now(),
  -- ต้องมีหลักฐานอย่างน้อยหนึ่งอย่าง ติ๊กเฉย ๆ ไม่พอ
  constraint consent_records_evidence_chk check (signature_path is not null or photo_path is not null)
);
create index if not exists consent_records_session_idx on consent_records(session_id, created_at desc);
alter table consent_records enable row level security;
-- ไม่มี policy → อ่าน/เขียนได้เฉพาะเซิร์ฟเวอร์ (service role) ซึ่งตรวจความเป็นเจ้าของก่อน
revoke all on consent_records from anon, authenticated;

-- ลายเซ็นและรูปผู้สูงอายุ: ถังปิด ไม่มีลิงก์สาธารณะ เปิดได้ด้วยลิงก์อายุสั้นที่เซิร์ฟเวอร์ออกให้เจ้าของเท่านั้น
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('consent', 'consent', false, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

alter table clips add column if not exists topic text;

-- หน้าหลักเรียงตามเวลาของแต่ละบัญชี/ผู้เล่า: ดัชนีคู่นี้ทำให้ไม่ต้องอ่านทั้งตารางเมื่อข้อมูลโตขึ้น
create index if not exists sessions_user_time_idx on sessions(user_id, created_at desc);
create index if not exists clips_session_time_idx on clips(session_id, created_at);


-- ═══════════════════════════════════════════════════════════════
-- v11: หนังสือทั้งเล่มของแต่ละท่าน + รูปครอบครัว
--
-- sessions.book_*: เล่มรวมทุกบทที่ยืนยันแล้วของผู้เล่าหนึ่งท่าน มีลิงก์ของตัวเอง
--   ลิงก์รายบทที่เคยส่งไปแล้วยังใช้ได้ และเห็นแค่บทนั้นเหมือนเดิม
--   ค่าเริ่มต้นเป็นฟังก์ชันสุ่ม Postgres จึงสุ่มให้ผู้เล่าเดิมทุกคนคนละค่าตอนเพิ่มคอลัมน์
-- photos: รูปอยู่กับถ้อยคำ (claim) ของคลิป ลบคลิปหรือลบท่านแล้วแถวหายตาม (ไฟล์ในถังลบในโค้ด)
-- ⚠️ ต้องรันก่อนขึ้นโค้ดชุดนี้ · รันซ้ำได้ ไม่ลบข้อมูลเดิม
-- ═══════════════════════════════════════════════════════════════
alter table sessions add column if not exists book_token text not null default encode(gen_random_bytes(12), 'hex');
create unique index if not exists sessions_book_token_idx on sessions(book_token);
alter table sessions add column if not exists book_title text;
alter table sessions add column if not exists book_note  text;
alter table sessions add column if not exists book_by    text;
alter table chapters add column if not exists quote_id   text;

create table if not exists photos (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  clip_id    uuid references clips(id) on delete cascade,
  claim_id   text,
  path       text not null,
  caption    text not null default '',
  w          int  not null,
  h          int  not null,
  created_at timestamptz not null default now()
);
create index if not exists photos_session_idx on photos(session_id, created_at);
create index if not exists photos_clip_idx on photos(clip_id);
alter table photos enable row level security;
-- ไม่มี policy → อ่าน/เขียนได้เฉพาะเซิร์ฟเวอร์ (service role) ซึ่งตรวจความเป็นเจ้าของก่อน
revoke all on photos from anon, authenticated;

-- รูปคนในครอบครัว: ถังปิด หน้าหนังสือออกลิงก์อายุสั้นให้ทุกครั้งที่เปิด ยกเลิกลิงก์หนังสือแล้วจึงเปิดรูปไม่ได้ด้วย
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 4194304, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = 4194304, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];


-- ═══════════════════════════════════════════════════════════════
-- v12: เล่มที่ครอบครัวจัดเอง (ย้าย ย่อ ซ้อน เอาออก) เก็บเป็นโครงหน้า ไม่เก็บคำของท่านซ้ำ
--
-- แยกตารางจาก sessions เพราะหนึ่งเล่มอาจใหญ่หลายแสนตัวอักษร หน้าหลักที่ดึงรายชื่อท่านต้องไม่โหลดไปด้วย
-- rev กันสองเครื่องเปิดแก้พร้อมกันแล้วเขียนทับกัน
-- ⚠️ ต้องรันก่อนขึ้นโค้ดชุดนี้ · รันซ้ำได้ ไม่ลบข้อมูลเดิม
-- ═══════════════════════════════════════════════════════════════
create table if not exists book_designs (
  session_id uuid primary key references sessions(id) on delete cascade,
  design     jsonb,
  rev        int not null default 1,
  updated_at timestamptz not null default now()
);
alter table book_designs enable row level security;
-- ไม่มี policy → อ่าน/เขียนได้เฉพาะเซิร์ฟเวอร์ (service role) ซึ่งตรวจความเป็นเจ้าของก่อน
revoke all on book_designs from anon, authenticated;


-- ═══════════════════════════════════════════════════════════════
-- v13: ปิดถังเสียง + ปิดการเขียนตรงจากคนนอก (ตรวจความปลอดภัย ธ.ค. 2569)
--
-- ⚠️⚠️ ต้องรัน "หลัง" ขึ้นโค้ดชุดนี้แล้วเท่านั้น (ต่างจากส่วนอื่นที่ต้องรันก่อน)
--   โค้ดเก่าให้เบราว์เซอร์เปิดไฟล์จากลิงก์สาธารณะ ปิดถังก่อนขึ้นโค้ด = กดฟังไม่ได้ทั้งเว็บจนกว่าโค้ดใหม่จะขึ้น
--   โค้ดใหม่ทำงานได้ทั้งก่อนและหลังรันส่วนนี้ แต่ช่องโหว่ยังเปิดอยู่จนกว่าจะรัน
-- ต้องมี SUPABASE_SERVICE_ROLE_KEY บน Vercel (มีอยู่แล้วถ้ารัน v9 แล้ว)
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม ไฟล์เสียงและแถวเก่าใช้ต่อได้เลย ไม่ต้องย้าย
-- ถอยกลับ: update storage.buckets set public = true where id = 'clips';
-- ═══════════════════════════════════════════════════════════════

-- เดิมใครได้ลิงก์ไฟล์เสียงไปก็ฟังได้ตลอดไป แม้ครอบครัวยกเลิกลิงก์หนังสือแล้ว
-- ตอนนี้เสียงออกทาง /api/audio ซึ่งตรวจสิทธิ์ทุกครั้ง · QR ที่พิมพ์แล้วชี้ไปหน้า /clip จึงใช้ได้เหมือนเดิม
update storage.buckets set public = false where id = 'clips';

-- เดิม anon key เพิ่มแถวได้ตรง ๆ จึงยัดหลักฐานการลบ สถิติ และความเห็นปลอมได้ไม่จำกัด
-- ตอนนี้เซิร์ฟเวอร์เป็นคนเขียนด้วย service role
revoke all on events, paragraph_edits, deletion_log, feedback, admin_access_log from anon, authenticated;
drop policy if exists insert_only on events;
drop policy if exists insert_only on paragraph_edits;
drop policy if exists insert_only on deletion_log;
drop policy if exists insert_only on feedback;

-- ฟังก์ชันของ v8 ไม่มี policy ไหนใช้แล้วตั้งแต่ v9 แต่ยังเรียกผ่าน REST ถามได้ว่ารหัสผู้เล่านี้มีจริงไหม
revoke all on function owns_session(uuid) from public, anon, authenticated;
