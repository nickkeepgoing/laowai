/**
 * ด่านตรวจสิทธิ์ของ /admin + ความเป็นส่วนตัวของไฟล์ส่งออก
 *
 * รายการหน้าและ route ดึงจากโฟลเดอร์ app/ ตอนรันเทสต์
 * ใครเพิ่มหน้าหรือ route ใหม่ใต้ /admin จะถูกเทสต์ด่านตรวจสิทธิ์ให้อัตโนมัติ ลืมไม่ได้
 */

import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";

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

async function seedSession(request: APIRequestContext, opts: { research: boolean; audio: boolean; region: string }) {
  const multipart: Record<string, string | { name: string; mimeType: string; buffer: Buffer }> = {
    elderName: SECRET_NAME,
    relation: SECRET_RELATION,
    topic: "childhood",
    region: opts.region,
    visitFrequency: "monthly",
    consentAudio: { name: "c.webm", mimeType: "audio/webm", buffer: Buffer.alloc(300) },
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
  return { sessionId: s.session.id as string, clipId: clip.clip.id as string, chapter: ch.chapter as { shareToken: string } };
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
