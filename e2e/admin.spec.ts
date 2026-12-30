/**
 * ด่านตรวจสิทธิ์ของ /admin + ความเป็นส่วนตัวของไฟล์ส่งออก
 *
 * รายการหน้าและ route ดึงจากโฟลเดอร์ app/ ตอนรันเทสต์
 * ใครเพิ่มหน้าหรือ route ใหม่ใต้ /admin จะถูกเทสต์ด่านตรวจสิทธิ์ให้อัตโนมัติ ลืมไม่ได้
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { safeNext } from "../lib/chrome";
import { CONSENT_VERSION } from "../lib/consent";

const ADMIN = "admin@test.local";
const USER = "family@test.local";

function walk(dir: string, file: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return walk(p, file);
    return n === file ? [p] : [];
  });
}
const toUrl = (root: string, p: string) =>
  "/" +
  relative("app", p.slice(0, -(root.length + 1)))
    .split(sep)
    .join("/")
    .replace(/\[[^\]]+\]/g, "no-such-id");

const PAGES = walk(join("app", "admin"), "page.tsx").map((p) => toUrl("page.tsx", p));
const API = walk(join("app", "api", "admin"), "route.ts").map((p) => toUrl("route.ts", p));

const as = (email: string | null) => ({
  headers: (email ? { cookie: `laowai_dev_email=${email}` } : {}) as Record<string, string>,
});

test("พบหน้าและ route ของแอดมินครบ", () => {
  expect(PAGES).toContain("/admin");
  expect(PAGES.length).toBeGreaterThanOrEqual(8);
  expect(API.length).toBeGreaterThanOrEqual(5);
});

test.describe("ยังไม่ล็อกอิน", () => {
  for (const url of PAGES) {
    test(`${url} → ไปหน้า login`, async ({ request }) => {
      const res = await request.get(url, { maxRedirects: 0 });
      expect([307, 308]).toContain(res.status());
      expect(res.headers()["location"]).toContain("/login");
    });
  }
  for (const url of API) {
    test(`GET/POST ${url} → 401`, async ({ request }) => {
      expect((await request.get(url)).status()).toBe(401);
      expect((await request.post(url, { data: {} })).status()).toBe(401);
    });
  }
});

test.describe("ผู้ใช้ทั่วไป", () => {
  for (const url of PAGES) {
    test(`${url} → 403`, async ({ request }) => {
      expect((await request.get(url, as(USER))).status()).toBe(403);
    });
  }
  for (const url of API) {
    test(`GET/POST ${url} → 403`, async ({ request }) => {
      expect((await request.get(url, as(USER))).status()).toBe(403);
      expect((await request.post(url, { ...as(USER), data: {} })).status()).toBe(403);
    });
  }
});

test.describe("แอดมิน", () => {
  for (const url of PAGES.filter((u) => !u.includes("no-such-id"))) {
    test(`${url} → 200`, async ({ request }) => {
      expect((await request.get(url, as(ADMIN))).status()).toBe(200);
    });
  }
  for (const url of API) {
    test(`${url} → ผ่านด่าน (ไม่ใช่ 401/403)`, async ({ request }) => {
      const s = (await request.get(url, as(ADMIN))).status();
      expect([401, 403]).not.toContain(s);
    });
  }
});

/* ───────── ข้อมูลตัวอย่างผ่าน API จริงของแอป ───────── */

const SECRET_NAME = "ยายทดสอบลับมาก";
const SECRET_RELATION = "ยายของน้องเทสต์ลับ";

/** PNG 1×1 ใช้แทนลายเซ็น · ทุกที่ที่เพิ่มผู้เล่าใช้ชุดเดียวกัน */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const signed = () => ({
  consentAgreed: "1",
  consentVersion: CONSENT_VERSION,
  signature: { name: "s.png", mimeType: "image/png", buffer: PNG },
});

async function seedSession(request: APIRequestContext, opts: { research: boolean; audio: boolean; region: string }) {
  const multipart: Record<string, string | { name: string; mimeType: string; buffer: Buffer }> = {
    elderName: SECRET_NAME,
    relation: SECRET_RELATION,
    topic: "childhood",
    region: opts.region,
    visitFrequency: "monthly",
    ...signed(),
  };
  if (opts.research) multipart.researchConsent = "1";
  if (opts.audio) multipart.audioTrainingConsent = "1";
  const s = await (await request.post("/api/session", { multipart })).json();
  const clip = await (
    await request.post("/api/analyze", {
      multipart: {
        audio: { name: "a.webm", mimeType: "audio/webm", buffer: Buffer.alloc(300) },
        question: "บ้านตอนเด็ก ๆ อยู่แถวไหนคะ หน้าตาบ้านเป็นยังไง",
        sessionId: s.session.id,
        durationMs: "60000",
        questionSource: "bank",
        questionId: "childhood-1",
      },
    })
  ).json();
  const ch = await (
    await request.post("/api/compose", { data: { sessionId: s.session.id, title: "วัยเด็ก", elderName: SECRET_NAME } })
  ).json();
  await request.patch("/api/chapter", { data: { chapterId: ch.chapter.id, approved: true } });
  return { bookToken: s.session.bookToken as string, sessionId: s.session.id as string, clipId: clip.clip.id as string, chapter: ch.chapter as { shareToken: string } };
}

test.describe("ความเป็นส่วนตัว", () => {
  test("ไฟล์ส่งออกทุกไฟล์ไม่มีชื่อ ความสัมพันธ์ อีเมล ลิงก์เสียง หรือ share token", async ({ request }) => {
    const a = await seedSession(request, { research: true, audio: false, region: "northeast" });
    const b = await seedSession(request, { research: false, audio: false, region: "north" });

    // คู่คำถิ่นที่ครอบครัว opt-in ผูกคลิป แต่ session ไม่ได้ยอมให้ใช้เสียงฝึก AI
    await request.post("/api/correct", {
      data: { asrText: "บ่ฮู้", humanText: "บ่ฮู้จัก", region: "northeast", clipId: a.clipId, optIn: true },
    });
    const list = (await (await request.get("/api/admin/corrections", as(ADMIN))).json()).corrections as {
      id: string;
      clipId: string | null;
    }[];
    for (const c of list) {
      await request.post("/api/admin/corrections", { ...as(ADMIN), data: { id: c.id, status: "accepted" } });
    }

    const files = [
      "/api/admin/export?kind=dialect&format=csv",
      "/api/admin/export?kind=dialect&format=jsonl",
      "/api/admin/export?kind=sessions",
      "/api/admin/export?kind=transcripts",
    ];
    for (const f of files) {
      const res = await request.get(f, as(ADMIN));
      expect(res.status(), f).toBe(200);
      const body = await res.text();
      for (const banned of [
        SECRET_NAME,
        SECRET_RELATION,
        ADMIN,
        USER,
        "@",
        "http",
        "data:audio",
        a.chapter.shareToken,
        b.chapter.shareToken,
        a.bookToken,
        b.bookToken,
        a.sessionId,
        b.sessionId,
      ]) {
        expect(body, `${f} มี "${banned}"`).not.toContain(banned);
      }
    }

    // ไม่ได้ยอมให้ใช้เสียง → ห้ามมีรหัสคลิปในไฟล์ฝึก AI
    const jsonl = await (await request.get(files[1], as(ADMIN))).text();
    expect(jsonl).not.toContain(a.clipId);

    // ไฟล์ตัวแปรวิจัยมีเฉพาะครอบครัวที่ยอม (1 จาก 2)
    const sessions = await (await request.get(files[2], as(ADMIN))).text();
    expect(sessions).toContain("northeast");
    expect(sessions).not.toContain(",north,");
  });

  test("เนื้อหาของครอบครัวที่ไม่ยินยอม → 403 แม้เป็นแอดมิน", async ({ request }) => {
    const b = await seedSession(request, { research: false, audio: false, region: "south" });
    expect((await request.get(`/admin/research/${b.sessionId}`, as(ADMIN))).status()).toBe(403);
  });

  test("เนื้อหาของครอบครัวที่ยินยอม → แอดมินเปิดได้ และถูกบันทึกการเข้าถึง", async ({ request }) => {
    const a = await seedSession(request, { research: true, audio: true, region: "central" });
    expect((await request.get(`/admin/research/${a.sessionId}`, as(ADMIN))).status()).toBe(200);
    const privacy = await (await request.get("/admin/privacy", as(ADMIN))).text();
    expect(privacy).toContain(a.sessionId.slice(0, 8));
  });

  test("หน้ารายการและหน้าสรุปไม่มีชื่อผู้เล่าหรือข้อความความสัมพันธ์", async ({ request }) => {
    await seedSession(request, { research: true, audio: true, region: "central" });
    for (const url of PAGES.filter((u) => !u.includes("no-such-id"))) {
      const html = await (await request.get(url, as(ADMIN))).text();
      expect(html, url).not.toContain(SECRET_NAME);
      expect(html, url).not.toContain(SECRET_RELATION);
    }
  });
});

test.describe("ทีมงาน", () => {
  const MEMBER = "helper@test.local";
  const team = (who: string, data: object) => ({ ...as(who), data });

  test("เจ้าของชวนคนเข้าทีมได้ คนที่ถูกชวนเข้า /admin ได้แต่ชวนต่อไม่ได้ เอาออกแล้วเข้าไม่ได้", async ({ request }) => {
    expect((await request.get("/admin", as(MEMBER))).status()).toBe(403);

    const add = await request.post("/api/admin/team", team(ADMIN, { action: "add", email: "Helper@Test.local" }));
    expect(add.status()).toBe(200);
    expect((await request.get("/admin", as(MEMBER))).status()).toBe(200);

    // ทีมงานที่ถูกชวน เพิ่ม/เอาคนออกไม่ได้ — เฉพาะเจ้าของใน ADMIN_EMAILS
    expect((await request.post("/api/admin/team", team(MEMBER, { action: "add", email: "x@test.local" }))).status()).toBe(403);
    expect((await request.post("/api/admin/team", team(MEMBER, { action: "remove", email: MEMBER }))).status()).toBe(403);
    expect((await request.get("/admin", as("x@test.local"))).status()).toBe(403);

    // เจ้าของเอาออกจากหน้าเว็บไม่ได้ (กันล็อกตัวเองออก)
    expect((await request.post("/api/admin/team", team(ADMIN, { action: "remove", email: ADMIN }))).status()).toBe(400);

    expect((await request.post("/api/admin/team", team(ADMIN, { action: "remove", email: MEMBER }))).status()).toBe(200);
    expect((await request.get("/admin", as(MEMBER))).status()).toBe(403);

    // ทุกการเพิ่ม/เอาออกถูกบันทึก
    const privacy = await (await request.get("/admin/privacy", as(ADMIN))).text();
    expect(privacy).toContain(`เพิ่ม ${MEMBER} เข้าทีมดูแลระบบ`);
    expect(privacy).toContain(`เอา ${MEMBER} ออกจากทีมดูแลระบบ`);
  });
});

test.describe("ตั้งค่าเว็บ", () => {
  test("แอดมินตั้งลิงก์ติดต่อจากหน้าเว็บ แล้วปุ่มติดต่อขึ้นบนหน้าแรก", async ({ request }) => {
    expect((await request.post("/api/admin/settings", { ...as(USER), data: { contactUrl: "@x" } })).status()).toBe(403);
    expect(
      (await request.post("/api/admin/settings", { ...as(ADMIN), data: { contactUrl: "javascript:alert(1)" } })).status()
    ).toBe(400);

    const ok = await request.post("/api/admin/settings", { ...as(ADMIN), data: { contactUrl: "@laowai" } });
    expect(ok.status()).toBe(200);
    expect((await ok.json()).contactUrl).toBe("https://line.me/R/ti/p/@laowai");
    expect(await (await request.get("/")).text()).toContain("https://line.me/R/ti/p/@laowai");

    // อีเมลกลายเป็น mailto: · ค่าว่าง = ซ่อนปุ่ม
    const mail = await request.post("/api/admin/settings", { ...as(ADMIN), data: { contactUrl: "Team@Example.com" } });
    expect((await mail.json()).contactUrl).toBe("mailto:team@example.com");
    await request.post("/api/admin/settings", { ...as(ADMIN), data: { contactUrl: "" } });
    expect(await (await request.get("/")).text()).not.toContain("mailto:team@example.com");
  });
});

test.describe("สิทธิ์เจ้าของและลิงก์เชิญ", () => {
  const post = (who: string, data: object) => ({ ...as(who), data });

  test("ลิงก์เชิญใช้ได้ครั้งเดียว เจ้าของที่ถูกเชิญจัดการทีมได้ แอดมินธรรมดาทำไม่ได้", async ({ request }) => {
    const OWNER2 = "owner2@test.local";
    const HELPER = "helper2@test.local";

    // ไม่ล็อกอินรับคำเชิญไม่ได้ · token มั่วได้ 410
    expect((await request.post("/api/invite", { data: { token: "x" } })).status()).toBe(401);
    expect((await request.post("/api/invite", post(OWNER2, { token: "a".repeat(43) }))).status()).toBe(410);

    // เจ้าของสร้างลิงก์ระดับเจ้าของ
    const inv = await request.post("/api/admin/team", post(ADMIN, { action: "invite", role: "owner" }));
    expect(inv.status()).toBe(200);
    const token = (await inv.json()).url.split("/invite/")[1];

    // เปิดหน้าเชิญเฉย ๆ (เหมือนบอทพรีวิวของ LINE) ต้องไม่ใช้ลิงก์ไป และบอกว่าใครเชิญ
    const look = async () => (await request.get(`/invite/${token}`, as(OWNER2))).text();
    expect(await look()).toContain(ADMIN);
    expect((await request.post("/api/invite", post(OWNER2, { token }))).status()).toBe(200);
    // ใช้ซ้ำไม่ได้ แม้เป็นคนอื่น
    expect((await request.post("/api/invite", post(HELPER, { token }))).status()).toBe(410);
    const used = await look();
    expect(used).toContain("ลิงก์เชิญนี้ใช้ไม่ได้แล้ว");
    expect(used).not.toContain(ADMIN);

    // เจ้าของคนใหม่เชิญคนอื่นต่อได้ (สิทธิ์เท่าเจ้าของเดิม)
    const add = await request.post("/api/admin/team", post(OWNER2, { action: "add", email: HELPER, role: "admin" }));
    expect(add.status()).toBe(200);
    expect((await request.get("/admin", as(HELPER))).status()).toBe(200);

    // แอดมินธรรมดาสร้างลิงก์/เปลี่ยนสิทธิ์ไม่ได้
    expect((await request.post("/api/admin/team", post(HELPER, { action: "invite" }))).status()).toBe(403);
    expect((await request.post("/api/admin/team", post(HELPER, { action: "role", email: HELPER, role: "owner" }))).status()).toBe(403);

    // เลื่อน/ลดสิทธิ์ได้ และมีบันทึก
    expect((await request.post("/api/admin/team", post(ADMIN, { action: "role", email: HELPER, role: "owner" }))).status()).toBe(200);
    expect((await request.post("/api/admin/team", post(HELPER, { action: "invite" }))).status()).toBe(200);
    await request.post("/api/admin/team", post(ADMIN, { action: "remove", email: HELPER }));
    await request.post("/api/admin/team", post(ADMIN, { action: "remove", email: OWNER2 }));
    expect((await request.get("/admin", as(OWNER2))).status()).toBe(403);

    const privacy = await (await request.get("/admin/privacy", as(ADMIN))).text();
    expect(privacy).toContain("รับคำเชิญเข้าทีม");
    expect(privacy).toContain(`เปลี่ยนสิทธิ์ ${HELPER} เป็นเจ้าของ`);
  });
});

test.describe("โปรไฟล์", () => {
  test("แก้ชื่อได้ ไฟล์ที่ไม่ใช่รูปจริงถูกปฏิเสธ ไม่ล็อกอินแก้ไม่ได้", async ({ request }) => {
    expect((await request.post("/api/account", { multipart: { name: "x" } })).status()).toBe(401);

    const ok = await request.post("/api/account", { ...as(USER), multipart: { name: "  คุณ  ทดสอบ\u200b " } });
    expect(ok.status()).toBe(200);
    expect((await ok.json()).name).toBe("คุณ ทดสอบ");

    // SVG แอบตั้งชื่อเป็น .png — ตรวจจาก byte จริงจึงไม่ผ่าน
    const svg = await request.post("/api/account", {
      ...as(USER),
      multipart: { photo: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("<svg onload=alert(1)/>") } },
    });
    expect(svg.status()).toBe(415);

    const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4c40000000049454e44ae426082", "hex");
    const pic = await request.post("/api/account", {
      ...as(USER),
      multipart: { photo: { name: "a.png", mimeType: "image/png", buffer: png } },
    });
    expect(pic.status()).toBe(200);
    expect((await pic.json()).avatar).toMatch(/^data:image\/png;base64,/);

    expect((await request.post("/api/account", { ...as(USER), multipart: { name: "" } })).status()).toBe(400);
  });
});

test.describe("แยกข้อมูลแต่ละครอบครัว", () => {
  test("บ้านอื่นเปิด สัมภาษณ์ต่อ หรือลบคลิปของเราไม่ได้ ส่วนหน้าแชร์ด้วย token ยังเปิดได้", async ({ request }) => {
    const OWNER = "family-a@test.local";
    const OTHER = "family-b@test.local";
    const s = await (
      await request.post("/api/session", {
        ...as(OWNER),
        multipart: {
          elderName: "ยายลับเฉพาะ",
          relation: "ยาย",
          topic: "childhood",
          ...signed(),
        },
      })
    ).json();
    const id = s.session.id as string;

    const clip = await (
      await request.post("/api/analyze", {
        ...as(OWNER),
        multipart: {
          audio: { name: "a.webm", mimeType: "audio/webm", buffer: Buffer.alloc(300) },
          question: "บ้านตอนเด็ก ๆ อยู่แถวไหนคะ",
          sessionId: id,
          durationMs: "60000",
        },
      })
    ).json();

    // เจ้าของเปิดได้ · บ้านอื่นและคนไม่ล็อกอินเห็นเหมือนไม่มีอยู่
    expect(await (await request.get(`/interview/${id}`, as(OWNER))).text()).toContain("ยายลับเฉพาะ");
    expect(await (await request.get(`/interview/${id}`, as(OTHER))).text()).not.toContain("ยายลับเฉพาะ");
    expect(await (await request.get(`/interview/${id}`)).text()).not.toContain("ยายลับเฉพาะ");

    // บ้านอื่นอัดคลิปใส่ session เรา หรือสั่งลืมคลิปของเราไม่ได้
    const inject = await request.post("/api/analyze", {
      ...as(OTHER),
      multipart: { audio: { name: "a.webm", mimeType: "audio/webm", buffer: Buffer.alloc(300) }, question: "x", sessionId: id, durationMs: "1000" },
    });
    expect(inject.status()).toBeGreaterThanOrEqual(400);
    const forget = await request.post("/api/forget", { ...as(OTHER), data: { clipId: clip.clip.id, sessionId: id } });
    expect(forget.status()).toBe(404);
    expect(await (await request.get(`/interview/${id}`, as(OWNER))).text()).toContain("ยายลับเฉพาะ");
  });

  test("เจ้าของยกเลิกลิงก์และลบข้อมูลทั้งหมดได้ บ้านอื่นทำกับของเราไม่ได้", async ({ request }) => {
    const make = async (email: string, elderName: string) => {
      const f = { elderName, relation: "ยาย", topic: "childhood", ...signed() };
      const id = (await (await request.post("/api/session", { ...as(email), multipart: f })).json()).session.id as string;
      const audio = { name: "a.webm", mimeType: "audio/webm", buffer: Buffer.alloc(300) };
      await request.post("/api/analyze", { ...as(email), multipart: { audio, question: "q", sessionId: id, durationMs: "60000" } });
      const c = await (await request.post("/api/compose", { ...as(email), data: { sessionId: id, title: "วัยเด็ก", elderName } })).json();
      // ยังไม่ยืนยัน: เจ้าของเห็นปุ่มไปหน้าตรวจ คนอื่นที่ถือลิงก์ไม่เห็นทั้งปุ่มและชื่อท่าน
      const draft = async (who: string | null) => (await request.get(`/book/${c.chapter.shareToken}`, as(who))).text();
      expect(await draft(email)).toContain(`/review/${c.chapter.id}`);
      const stranger = await draft(null);
      expect(stranger).not.toContain(`/review/${c.chapter.id}`);
      expect(stranger).not.toContain(elderName);
      await request.patch("/api/chapter", { ...as(email), data: { chapterId: c.chapter.id, approved: true } });
      return { id, chapterId: c.chapter.id as string, token: c.chapter.shareToken as string };
    };
    const A = "del-a@test.local";
    const B = "del-b@test.local";
    const a = await make(A, "ยายเอลบได้");
    const b = await make(B, "ยายบีต้องอยู่");
    const book = async (token: string) => (await request.get(`/book/${token}`)).text();
    expect(await book(a.token)).toContain("ยายเอลบได้");

    // ยกเลิกลิงก์: บ้านอื่นและคนไม่ล็อกอินทำไม่ได้ · เจ้าของทำแล้วลิงก์เดิมตาย
    const revoke = (email: string | null) => request.delete("/api/book", { ...as(email), data: { sessionId: a.id } });
    expect((await revoke(null)).status()).toBe(401);
    expect((await revoke(B)).status()).toBe(404);
    expect(await book(a.token)).toContain("ยายเอลบได้");
    expect((await revoke(A)).status()).toBe(200);
    expect(await book(a.token)).not.toContain("ยายเอลบได้");
    expect(await (await request.get("/library", as(A))).text()).toContain("ยายเอลบได้");

    // ลบทั้งหมด: ต้องล็อกอินและยืนยัน · ลบเฉพาะของตัวเอง
    const wipe = (email: string | null, data: object) => request.delete("/api/account", { ...as(email), data });
    expect((await wipe(null, { confirm: "ลบทั้งหมด" })).status()).toBe(401);
    expect((await wipe(A, {})).status()).toBe(400);
    const res = await wipe(A, { confirm: "ลบทั้งหมด" });
    expect((await res.json()).sessionIds).toEqual([a.id]);
    expect(await (await request.get("/library", as(A))).text()).not.toContain("ยายเอลบได้");
    expect(await (await request.get(`/interview/${a.id}`, as(A))).text()).not.toContain("ยายเอลบได้");
    expect(await book(b.token)).toContain("ยายบีต้องอยู่");
    expect(await (await request.get("/library", as(B))).text()).toContain("ยายบีต้องอยู่");
  });

  test("รูปและเล่มรวม: บ้านอื่นแตะไม่ได้ ลิงก์ไม่เผยบทที่ยังไม่ยืนยันหรือเสียงที่ไม่ได้ลงเล่ม", async ({ request }) => {
    const A = as("album-a@test.local");
    const B = as("album-b@test.local");
    const f = { elderName: "ยายอัลบั้ม", relation: "ยาย", topic: "childhood", ...signed() };
    const s = (await (await request.post("/api/session", { ...A, multipart: f })).json()).session as { id: string; bookToken: string };
    const talk = async (question: string, topic: string) => {
      const audio = { name: "a.webm", mimeType: "audio/webm", buffer: Buffer.alloc(300) };
      return (await (await request.post("/api/analyze", { ...A, multipart: { audio, question, topic, sessionId: s.id, durationMs: "60000" } })).json()).clip as { id: string; claims: { id: string }[] };
    };
    const compose = async (title: string) =>
      (await (await request.post("/api/compose", { ...A, data: { sessionId: s.id, title, elderName: "ยายอัลบั้ม" } })).json()).chapter as { id: string; shareToken: string };
    const told = await talk("คำถามที่ลงเล่ม", "บทเปิดเผย");
    const done = await compose("บทเปิดเผย");
    await request.patch("/api/chapter", { ...A, data: { chapterId: done.id, approved: true } });
    await talk("คำถามที่ยังเป็นความลับ", "บทลับ");
    await compose("บทลับ");

    // รูป: ต้องล็อกอิน ต้องเป็นเจ้าของ ต้องเป็นรูปจริง ไม่ใหญ่เกิน และผูกกับถ้อยคำที่มีจริง
    const put = async (who: object, extra: object = {}, buffer: Buffer = PNG) =>
      request.post("/api/photo", { ...who, multipart: { sessionId: s.id, w: "1", h: "1", photo: { name: "p.png", mimeType: "image/png", buffer }, ...extra } });
    // คนไม่ล็อกอิน: เว็บจริงหยุดที่ 401 · โหมดทดสอบไม่มีระบบล็อกอินจริง จึงไปหยุดที่การตรวจเจ้าของ (404)
    const refused = [401, 404];
    expect(refused).toContain((await put(as(null))).status());
    expect((await put(B)).status()).toBe(404);
    expect((await put(A, {}, Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>"))).status()).toBe(415);
    expect((await put(A, {}, Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024)]))).status()).toBe(413);
    expect((await put(A, { clipId: told.id, claimId: "ไม่มีจริง" })).status()).toBe(404);
    expect((await put(A)).status()).toBe(200);
    const pic = (await (await put(A, { clipId: told.id, claimId: told.claims[0].id, caption: "<b>ยายกับแม่</b>" })).json()).photo as { id: string };
    for (const method of ["patch", "delete"] as const) {
      expect((await request[method]("/api/photo", { ...B, data: { id: pic.id, caption: "x" } })).status()).toBe(404);
      expect(refused).toContain((await request[method]("/api/photo", { ...as(null), data: { id: pic.id } })).status());
    }

    // ชื่อเล่มและคำจากครอบครัว
    const note = { sessionId: s.id, title: "เล่มของบ้านเรา", note: "คำจากหลาน", by: "หลาน" };
    expect((await request.patch("/api/book", { ...B, data: note })).status()).toBe(404);
    expect(refused).toContain((await request.patch("/api/book", { ...as(null), data: note })).status());
    expect((await request.patch("/api/book", { ...A, data: note })).status()).toBe(200);
    expect(await (await request.get(`/cover/${s.id}`, B)).text()).not.toContain("ยายอัลบั้ม");
    expect(await (await request.get(`/cover/${s.id}`, A)).text()).toContain("เล่มของบ้านเรา");

    // คนนอกที่ถือลิงก์: เห็นเฉพาะบทที่ยืนยัน และไม่ได้เสียงหรือคำถามของเรื่องที่ไม่ได้ลงเล่ม
    for (const path of [`/book/${s.bookToken}`, `/clip/${s.bookToken}`, `/book/${done.shareToken}`]) {
      const html = await (await request.get(path)).text();
      expect(html, path).toContain("ยายอัลบั้ม");
      expect(html, path).toContain("คำถามที่ลงเล่ม");
      expect(html, path).not.toContain("ความลับ");
      expect(html, path).not.toContain("บทลับ");
      expect(html, path).not.toContain("<b>ยายกับแม่</b>");
    }
    expect(await (await request.get(`/book/${s.bookToken}`)).text()).toContain("คำจากหลาน");

    // ยกเลิกลิงก์ทีเดียว ตายทั้งลิงก์เล่มและลิงก์รายบทเก่า
    expect((await request.delete("/api/book", { ...A, data: { sessionId: s.id } })).status()).toBe(200);
    for (const t of [s.bookToken, done.shareToken]) expect(await (await request.get(`/book/${t}`)).text()).not.toContain("ยายอัลบั้ม");
  });

  test("ทำต่อเริ่มที่คำถามแรกที่ยังไม่ได้ตอบ", async ({ request }) => {
    const O = as("resume@test.local");
    const f = { elderName: "ยายทำต่อ", relation: "ยาย", topic: "childhood", ...signed() };
    const id = (await (await request.post("/api/session", { ...O, multipart: f })).json()).session.id;
    /** คำถามใหญ่กลางจอ (Phrases ห่อเป็นคำ ๆ จึงต้องแกะแท็กออกก่อน) */
    const asking = async () =>
      ((await (await request.get(`/interview/${id}`, O)).text()).match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "").replace(/<[^>]+>/g, "");
    const [{ text: q1 }, { text: q2 }] = JSON.parse(readFileSync("data/questions.json", "utf8")).find((t: { id: string }) => t.id === "childhood").questions;
    expect(await asking()).toBe(q1);
    const audio = { name: "a.webm", mimeType: "audio/webm", buffer: Buffer.alloc(300) };
    await request.post("/api/analyze", { ...O, multipart: { audio, question: q1, sessionId: id, durationMs: "60000" } });
    expect(await asking()).toBe(q2);
  });

  test("เพิ่มผู้เล่าต้องมีเอกสารที่เซ็นแล้ว และบ้านอื่นเปิดหรือถอนแทนไม่ได้", async ({ request }) => {
    const [A, B] = [as("sign-a@test.local"), as("sign-b@test.local")];
    const base = { elderName: "ยายเซ็นแล้ว", relation: "ยาย", topic: "childhood" };
    const add = async (over: Record<string, unknown>) => {
      const multipart = Object.fromEntries(Object.entries({ ...base, ...signed(), ...over }).filter(([, v]) => v !== undefined)) as ReturnType<typeof signed>;
      return request.post("/api/session", { ...A, multipart });
    };
    expect((await add({ signature: undefined })).status(), "ไม่มีลายเซ็นหรือรูป").toBe(400);
    expect((await add({ consentAgreed: undefined })).status(), "ไม่ได้ติ๊ก").toBe(400);
    expect((await add({ consentVersion: "เก่า" })).status(), "อ่านคนละฉบับ").toBe(409);
    const svg = { name: "s.png", mimeType: "image/png", buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>") };
    expect((await add({ signature: svg })).status(), "ไฟล์ที่ไม่ใช่รูป").toBe(415);

    const id = (await (await add({ researchConsent: "1" })).json()).session.id as string;
    const doc = async (who: object) => (await request.get(`/consent/${id}`, { ...who, maxRedirects: 0 })).status();
    expect(await doc(A)).toBe(200);
    expect(await doc(B)).toBe(404);
    expect(await doc({})).toBe(307);

    const data = { sessionId: id, withdraw: "researchConsent" };
    expect((await request.patch("/api/session", { ...B, data })).status()).toBe(404);
    expect((await request.patch("/api/session", { ...A, data })).status()).toBe(200);
    // ยกเลิกแล้ว ทีมงานเปิดเนื้อหาไม่ได้ทันที
    expect((await request.get(`/admin/research/${id}`, as(ADMIN))).status()).not.toBe(200);

    const bye = { sessionId: id, confirm: "ถอนความยินยอม" };
    expect((await request.delete("/api/session", { data: bye })).status()).toBe(401);
    expect((await request.delete("/api/session", { ...B, data: bye })).status()).toBe(404);
    expect((await request.delete("/api/session", { ...A, data: { sessionId: id } })).status()).toBe(400);
    expect((await request.delete("/api/session", { ...A, data: bye })).status()).toBe(200);
    expect(await doc(A)).toBe(404);
  });

  test("คิดคำถามให้เฉพาะผู้เล่าของตัวเอง และชื่อเรื่องที่ตั้งเองไม่กลายเป็นโค้ด", async ({ request }) => {
    const [A, B] = [as("ask-a@test.local"), as("ask-b@test.local")];
    const f = { elderName: "ยายถามเก่ง", relation: "ยาย", topic: "", ...signed() };
    const id = (await (await request.post("/api/session", { ...A, multipart: f })).json()).session.id as string;
    const data = { sessionId: id, topic: "ตอนบวช", hint: "เคยขายก๋วยเตี๋ยว" };
    expect((await request.post("/api/questions", { ...B, data })).status()).toBe(404);
    const r = await (await request.post("/api/questions", { ...A, data })).json();
    expect(r.questions.length).toBeGreaterThan(0);
    const html = await (await request.get(`/interview/${id}?title=${encodeURIComponent("<script>x</script>บวช")}`, A)).text();
    expect(html).not.toContain("<script>x");
    expect(html).toContain("บวช");
  });
});

test("ผู้ช่วยตอบจากคู่มือ ไม่สะท้อนโค้ดที่พิมพ์มา", async ({ request }) => {
  const ask = (q: unknown) => request.post("/api/help", { ...as("help@test.local"), data: { q } });
  const r = await (await ask("ส่งให้พี่น้องในไลน์ยังไง")).json();
  expect(r.answer).toContain("แชร์");
  expect(r.link.href).toBe("/library#books");
  expect((await ask("  ")).status()).toBe(400);
  expect((await (await ask("<img src=x onerror=alert(1)>")).json()).answer).not.toContain("<img");
});

test("หนังสือตัวอย่างไม่มีประโยคที่ AI เขียนเกิน", async ({ request }) => {
  const html = await (await request.get("/book/demo-token-7f3a9c2e")).text();
  expect(html).toContain("ยายตื่นตีห้า");
  expect(html).not.toContain("มากที่สุดในหนึ่งวัน");
});

test.describe("ลิงก์หลังล็อกอิน (open redirect)", () => {
  test("?next= พาไปได้เฉพาะหน้าในเว็บเรา", async ({ request }) => {
    const bad = ["//evil.com", "/\\evil.com", "https://evil.com", "/\t/evil.com", "javascript:alert(1)"];
    for (const n of bad) expect(safeNext(n), n).toBe("/library");
    expect(safeNext("/invite/abc?x=1")).toBe("/invite/abc?x=1");

    // คนที่ล็อกอินอยู่แล้ว หน้า login จะพาไปต่อเอง และปุ่มออกจากระบบรับ next ด้วย
    for (const n of bad) {
      const login = await request.get(`/login?next=${encodeURIComponent(n)}`, { ...as("next@test.local"), maxRedirects: 0 });
      expect(login.headers().location ?? "", n).not.toContain("evil.com");
      const out = await request.post("/auth/signout", { form: { next: n }, maxRedirects: 0 });
      expect(new URL(out.headers().location, "http://x").pathname, n).toBe("/library");
    }
  });
});
