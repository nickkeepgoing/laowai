/**
 * ตรวจความปลอดภัยใน "โหมดที่เว็บจริงใช้" โดยไม่แตะ Supabase หรือ Gemini ของจริง
 *
 * e2e ทั้งชุดรันในโหมด memory จึงไม่เคยผ่านโค้ดของ Supabase เลย ทั้งที่เสียงของครอบครัวจริงอยู่ในทางนั้นทั้งหมด
 * สคริปต์นี้เปิดเซิร์ฟเวอร์ปลอมที่ตอบเท่าที่ lib/store.ts ถาม แล้วรันเว็บชี้มาที่นี่
 *
 * รัน: npm run test:supabase
 */

import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";

const FAKE = 3219;
const WEB = 3211;
const SB = `http://127.0.0.1:${FAKE}`;
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

type Row = Record<string, unknown>;
const [A, B] = [
  { id: uuid(1), email: "a@test.local" },
  { id: uuid(2), email: "b@test.local" },
];
const SID = uuid(10);
const [OLD, NEW, HTML] = [uuid(21), uuid(22), uuid(23)];
const TOKEN = "book-token-of-family-a";
const now = new Date().toISOString();
const BYTES = Buffer.from(Array.from({ length: 300 }, (_, i) => i % 251));

const clip = (id: string, audio_url: string, claim: string) => ({
  id, session_id: SID, audio_url, question: `ถาม ${claim}`, duration_ms: 1000, transcript: "ยายตื่นตีห้าทุกวัน", next_questions: [], created_at: now,
  claims: [{ id: claim, quote: "ยายตื่นตีห้าทุกวัน", summary: "", startMs: 0, endMs: 900, verified: true }],
});
const db: Record<string, Row[]> = {
  sessions: [{ id: SID, user_id: A.id, elder_name: "ยายจำลอง", relation: "ยาย", topic: "childhood", book_token: TOKEN, consent_audio_url: `${SB}/storage/v1/object/public/clips/consent.webm`, created_at: now }],
  // แถวเก่าเก็บลิงก์สาธารณะเต็ม แถวใหม่เก็บแค่ชื่อไฟล์ ต้องเล่นได้ทั้งคู่
  clips: [clip(OLD, `${SB}/storage/v1/object/public/clips/old.webm`, "c-old"), clip(NEW, "new.webm", "c-new"), clip(HTML, "page.webm", "c-html")],
  chapters: [
    {
      id: uuid(30), session_id: SID, user_id: A.id, title: "วัยเด็ก", approved: true, share_token: "chapter-token-1", created_at: now,
      paragraphs: ["c-old", "c-new"].map((c, i) => ({ id: `p${i}`, text: "ยายตื่นตีห้า", claimIds: [c], flags: [] })),
    },
  ],
};
const files = new Map([["old.webm", "audio/webm"], ["new.webm", "audio/webm;codecs=opus"], ["page.webm", "text/html"], ["consent.webm", "audio/webm"]]);

/** คำขอที่เข้ามา "<METHOD> <path> <กุญแจ>" · broken = ทำให้คำขอที่ตรงแบบนี้ล้ม */
const seen: string[] = [];
let broken: RegExp | null = null;

const fake = createServer(async (req, res) => {
  const url = new URL(req.url!, SB);
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks);
  const body = () => JSON.parse(raw.toString() || "{}");
  const key = (req.headers.authorization ?? "").replace("Bearer ", "");
  const line = `${req.method} ${url.pathname}`;
  seen.push(`${line} ${key}`);
  const send = (status: number, data: unknown, headers: Record<string, string> = {}) => {
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(req.method === "HEAD" ? undefined : JSON.stringify(data));
  };
  if (broken?.test(line)) return send(500, { message: "relation secret_table is broken" });

  if (url.pathname.includes(":generateContent")) {
    const quote = "ยายไปตลาดกับแม่ทุกเช้า";
    const text = JSON.stringify({ transcript: quote, claims: [{ quote, summary: "s", startMs: 0, endMs: 900 }], nextQuestions: [] });
    return send(200, { candidates: [{ content: { role: "model", parts: [{ text }] } }] });
  }
  if (url.pathname === "/auth/v1/user") {
    const u = [A, B].find((u) => u.id === key);
    return u ? send(200, { ...u, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: now }) : send(401, { msg: "no" });
  }

  const store = url.pathname.split("/storage/v1/object/")[1];
  if (store !== undefined) {
    // ถังปิดแล้ว ลิงก์สาธารณะเดิมใช้ไม่ได้
    if (store.startsWith("public/")) return send(400, { message: "Bucket not found" });
    const name = store.split("/").pop()!;
    if (req.method === "DELETE") {
      for (const p of body().prefixes) files.delete(p);
      return send(200, []);
    }
    if (req.method === "POST" && store.startsWith("sign/")) return send(200, { signedURL: `/object/${store}?token=signed` });
    if (req.method === "POST") {
      files.set(name, "audio/webm");
      return send(200, { Key: store, Id: "x" });
    }
    const type = files.get(name);
    if (!type || url.searchParams.get("token") !== "signed") return send(400, { message: "no" });
    const m = /bytes=(\d+)-(\d+)/.exec(req.headers.range ?? "");
    const part = m ? BYTES.subarray(+m[1], +m[2] + 1) : BYTES;
    res.writeHead(m ? 206 : 200, { "content-type": type, "content-length": part.length, "accept-ranges": "bytes", ...(m ? { "content-range": `bytes ${m[1]}-${m[2]}/${BYTES.length}` } : {}) });
    return res.end(part);
  }

  const table = url.pathname.split("/rest/v1/")[1];
  if (!table) return send(404, { message: line });
  const rows = (db[table] ??= []);
  const match = (r: Row) =>
    [...url.searchParams].every(([k, v]) => {
      if (["select", "order", "limit", "offset", "columns"].includes(k)) return true;
      const [op, x] = [v.slice(0, v.indexOf(".")), v.slice(v.indexOf(".") + 1)];
      const cell = r[k] ?? null;
      if (op === "eq") return String(cell) === x;
      if (op === "in") return x.slice(1, -1).split(",").includes(String(cell));
      if (op === "is") return cell === null;
      if (op === "gte") return String(cell) >= x;
      throw new Error(`เซิร์ฟเวอร์ปลอมไม่รู้จัก ${k}=${v}`);
    });
  let out = rows.filter(match);
  if (req.method === "POST") {
    out = [body()].flat().map((r: Row) => ({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...r }));
    rows.push(...out);
  } else if (req.method === "PATCH") for (const r of out) Object.assign(r, body());
  else if (req.method === "DELETE") db[table] = rows.filter((r) => !out.includes(r));
  const range = { "content-range": `0-${Math.max(0, out.length - 1)}/${out.length}` };
  if (!req.headers.accept?.includes("vnd.pgrst.object")) return send(200, out, range);
  return out.length === 1 ? send(200, out[0], range) : send(406, { code: "PGRST116", message: "0 rows", details: "The result contains 0 rows" });
});

/** cookie ล็อกอินแบบเดียวกับที่ @supabase/ssr เขียน · access token ปลอม = รหัสผู้ใช้ */
const as = (u: typeof A | null): Record<string, string> => {
  if (!u) return {};
  const s = { access_token: u.id, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: u };
  return { cookie: `sb-127-auth-token=base64-${Buffer.from(JSON.stringify(s)).toString("base64url")}` };
};
const call = (method: string, path: string, who: typeof A | null, data?: object | FormData, headers: Record<string, string> = {}) =>
  fetch(`http://localhost:${WEB}${path}`, {
    method,
    headers: { ...as(who), ...(data && !(data instanceof FormData) ? { "content-type": "application/json" } : {}), ...headers },
    body: data instanceof FormData ? data : data && JSON.stringify(data),
  });

async function main() {
  await new Promise<void>((r) => fake.listen(FAKE, "127.0.0.1", r));
  const web = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--turbopack", "--port", String(WEB)], {
    stdio: ["ignore", "ignore", process.env.SHOW_LOG ? "inherit" : "ignore"],
    env: {
      ...process.env,
      SUPABASE_URL: SB, SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service",
      NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      GEMINI_API_KEY: "fake", GOOGLE_GEMINI_BASE_URL: SB,
    },
  });
  try {
    for (let i = 0; ; i++) {
      if (await call("GET", "/api/audio/x", null).then((r) => r.status === 404, () => false)) break;
      assert.ok(i < 60, "เว็บไม่ขึ้น");
      await new Promise((r) => setTimeout(r, 1000));
    }

    // ── ไม่ล็อกอิน = เขียนอะไรไม่ได้เลยสักทาง (โหมด memory ตรวจข้อนี้ไม่ได้)
    const writes = ["POST session", "PATCH session", "DELETE session", "POST analyze", "POST compose", "PATCH chapter", "POST correct", "POST forget", "PATCH book", "DELETE book", "PUT book/design", "POST photo", "PATCH photo", "DELETE photo", "POST questions", "POST account", "DELETE account", "POST invite"];
    for (const w of writes) {
      const [method, path] = w.split(" ");
      assert.equal((await call(method, `/api/${path}`, null, {})).status, 401, w);
    }

    // ── เสียง: แถวเก่าและแถวใหม่เล่นได้ คนที่ไม่มีสิทธิ์ขอไม่ได้ ที่อยู่จริงของไฟล์ไม่หลุดออกไป
    for (const id of [OLD, NEW]) {
      for (const [who, q] of [[A, ""], [null, `?t=${TOKEN}`], [B, `?t=${TOKEN}`], [null, "?t=chapter-token-1"]] as const) {
        const r = await call("GET", `/api/audio/${id}${q}`, who);
        assert.equal(r.status, 200, `${id}${q}`);
        assert.deepEqual(Buffer.from(await r.arrayBuffer()), BYTES);
        assert.match(r.headers.get("cache-control")!, /private/);
      }
      const part = await call("GET", `/api/audio/${id}`, A, undefined, { range: "bytes=100-109" });
      assert.equal(part.status, 206);
      assert.equal(part.headers.get("content-range"), "bytes 100-109/300");
      assert.deepEqual(Buffer.from(await part.arrayBuffer()), BYTES.subarray(100, 110));
      for (const [who, q] of [[null, ""], [B, ""], [B, "?t=wrong-token-123"]] as const) assert.equal((await call("GET", `/api/audio/${id}${q}`, who)).status, 404);
    }
    assert.equal((await call("GET", `/api/audio/${HTML}?t=${TOKEN}`, null)).status, 404, "คลิปที่ไม่ได้ลงเล่ม");
    assert.equal((await call("GET", `/api/audio/${HTML}`, A)).headers.get("content-type"), "audio/webm", "ไฟล์ที่ไม่ใช่เสียงต้องไม่ถูกเปิดเป็นหน้าเว็บ");
    assert.equal((await call("GET", `/api/audio/${SID}`, A)).status, 200, "เสียงยินยอมแบบเก่า");
    assert.equal((await call("GET", `/api/audio/${SID}?t=${TOKEN}`, null)).status, 404, "เสียงยินยอมไม่ไปกับลิงก์หนังสือ");
    for (const page of [`/book/${TOKEN}`, `/clip/${TOKEN}`]) {
      const html = await (await call("GET", page, null)).text();
      assert.ok(html.includes(`/api/audio/${OLD}?t=${TOKEN}`), page);
      assert.ok(!html.includes("/storage/v1/"), `${page} มีที่อยู่ไฟล์จริง`);
    }

    // ── ส่งเสียง: AI ล้มหรือเก็บแถวไม่ได้ ต้องไม่เหลือไฟล์ค้าง และไม่เผยข้อความของฐานข้อมูล
    const talk = async () => {
      const f = new FormData();
      f.set("audio", new Blob([BYTES], { type: "audio/webm" }), "a.webm");
      for (const [k, v] of Object.entries({ question: "ถาม", sessionId: SID, durationMs: "1000" })) f.set(k, v);
      const r = await call("POST", "/api/analyze", A, f);
      return { status: r.status, text: await r.text() };
    };
    for (const what of [/generateContent/, /POST \/rest\/v1\/clips/]) {
      broken = what;
      const r = await talk();
      assert.equal(r.status, 500);
      assert.doesNotMatch(r.text, /secret_table/);
      assert.equal(files.size, 4, `ไฟล์ค้างเมื่อ ${what} ล้ม`);
    }
    broken = null;
    const ok = JSON.parse((await talk()).text).clip as { id: string; audioUrl: string };
    assert.equal(ok.audioUrl, `/api/audio/${ok.id}`);
    assert.match(db.clips.at(-1)!.audio_url as string, /^[0-9a-f-]{36}\.webm$/, "เก็บแค่ชื่อไฟล์ ไม่เก็บลิงก์");
    assert.equal((await call("GET", ok.audioUrl, A)).status, 200);

    // ── ลืม: ลบไฟล์ไม่ได้ = คลิปต้องยังอยู่ให้กดซ้ำ ลบได้ = หายทั้งไฟล์ แถว และย่อหน้า
    const forget = () => call("POST", "/api/forget", A, { clipId: OLD, sessionId: SID });
    broken = /DELETE \/storage/;
    assert.equal((await forget()).status, 500);
    assert.ok(db.clips.some((c) => c.id === OLD));
    broken = null;
    assert.equal((await forget()).status, 200);
    assert.ok(!files.has("old.webm") && !db.clips.some((c) => c.id === OLD));
    assert.equal((db.chapters[0].paragraphs as unknown[]).length, 1);

    // ── ยกเลิกลิงก์แล้วเสียงหยุดทันที
    assert.equal((await call("DELETE", "/api/book", A, { sessionId: SID })).status, 200);
    for (const t of [TOKEN, "chapter-token-1"]) assert.equal((await call("GET", `/api/audio/${NEW}?t=${t}`, null)).status, 404);

    // ── เพดาน AI ต่อวันนับจากฐานข้อมูล และเมื่อเต็มแล้วต้องไม่เรียก AI
    db.events.push(...Array.from({ length: 200 }, () => ({ type: "clip_submitted", session_id: SID, created_at: new Date().toISOString() })));
    const before = seen.filter((l) => l.includes("generateContent")).length;
    assert.equal((await talk()).status, 429);
    assert.equal((await call("POST", "/api/compose", A, { sessionId: SID, title: "วัยเด็ก" })).status, 429);
    assert.equal(seen.filter((l) => l.includes("generateContent")).length, before);

    // ── ทุกการเขียนใช้กุญแจเซิร์ฟเวอร์ ไม่งั้นปิดสิทธิ์ anon ใน SQL v13 แล้วสถิติกับหลักฐานการลบจะหายเงียบ ๆ
    const wrote = seen.filter((l) => /^(POST|PATCH|DELETE) \/(rest|storage)/.test(l));
    assert.ok(wrote.some((l) => l.includes("/deletion_log")) && wrote.some((l) => l.includes("/events")));
    assert.deepEqual(wrote.filter((l) => !l.endsWith(" service")), []);
    console.log("✅ โหมด Supabase: เสียงปิดจากคนนอก ไม่มีไฟล์ค้าง ลบได้จริง และเพดาน AI ทำงาน");
  } finally {
    fake.close();
    fake.closeAllConnections();
    // next dev แตก process ลูก บน Windows ต้องปิดทั้งสาย ไม่งั้นค้าง port ไว้
    // spawnSync ไม่ throw: taskkill คืนค่าผิดพลาดได้ถ้าลูกบางตัวปิดไปก่อน ซึ่งจะไปบังข้อที่ตรวจไม่ผ่านจริง ๆ
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(web.pid), "/T", "/F"]);
    else web.kill();
  }
}

void main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
