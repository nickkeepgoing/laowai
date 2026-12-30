"use client";

/**
 * หน้ากระดาษทุกชนิดในเล่ม และการตัดหน้า — ชุดเดียวใช้ทั้งเครื่องอ่านบนจอและตอนพิมพ์
 *
 * ของเดิมแยกสองร่าง เล่มที่พิมพ์ออกมาจึงไม่เหมือนบนจอ (ไม่มีปก หน้าสุดท้ายเหลือบรรทัดเดียว)
 * ตอนนี้ต่างกันแค่ขนาดหน้า และจุดเดียวในหัวเรื่อง: บนจอเป็นปุ่มฟัง บนกระดาษเป็น QR
 *
 * การตัดหน้าวัดความสูงจริงจาก <Measure> ไม่เดาจากจำนวนตัวอักษร เพราะภาษาไทยตัดบรรทัดไม่เท่ากัน
 * ⚠️ ขนาดตัวอักษรและระยะทุกค่าของสิ่งที่ถูกวัด ต้องมาจาก metrics() เท่านั้น ไม่งั้นวัดกับแสดงจริงไม่ตรงกันแล้วข้อความล้นหน้า
 */

import { Pause, Play } from "lucide-react";
import clsx from "clsx";
import { QRCodeSVG } from "qrcode.react";
import BookCover from "@/components/BookCover";
import Wave from "@/components/Wave";
import { Phrases } from "@/components/layout";
import { mmss, shortId, thaiNum, type Book, type Line, type Quote, type Story } from "@/lib/book";
import type { Photo } from "@/lib/types";

/* ═════════ ขนาด ═════════ */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export type Metrics = ReturnType<typeof metrics>;

export function metrics(w: number, h: number, zoom: number) {
  // ขั้นต่ำ 15px ก่อนขยาย — หนังสือเล่มนี้มีผู้สูงอายุเป็นคนอ่านด้วย
  const fs = Math.round(clamp(w * 0.034, 15, 17) * zoom * 10) / 10;
  const padX = Math.round(clamp(w * 0.105, 24, 58));
  const top = Math.round(padX * 1.15);
  // ขอบล่างมากกว่าขอบบนแบบหนังสือจริง และเป็นที่ของเลขหน้า
  const bottom = Math.max(50, Math.round(padX * 1.35));
  return {
    w,
    h,
    fs,
    /** เป็นพิกเซลเต็ม ความสูงของย่อหน้าจึงเป็นจำนวนเท่าของบรรทัดเสมอ */
    line: Math.round(fs * 1.9),
    indent: Math.round(fs * 1.6),
    padX,
    top,
    bottom,
    col: w - padX * 2,
    room: h - top - bottom - 2,
  };
}

/* ═════════ ชนิดของหน้า ═════════ */

/** mt = ระยะห่างจากชิ้นก่อนหน้า */
export type Block = { mt: number } & (
  | { kind: "head"; story: Story }
  | { kind: "para"; key: string; text: string; lead: boolean; clipId: string | null; startMs: number; endMs: number }
  | { kind: "photo"; photo: Photo; w: number; h: number; look: "bleed" | "side" | "column" | "page" }
);

export type PageOf =
  | { kind: "cover" | "front" | "contents" | "colophon" | "write" | "back" }
  | { kind: "opener"; ch: number }
  | { kind: "text"; ch: number; blocks: Block[] };

/* ═════════ ตัดหน้า ═════════ */

const lineKey = (ch: number, l: Line) => `${ch}/${l.id}`;

export function paginate(book: Book, m: Metrics, box: HTMLElement): PageOf[] {
  const tall = new Map([...box.children].map((e) => [(e as HTMLElement).dataset.m, e.getBoundingClientRect().height]));
  const probe = box.querySelector<HTMLElement>("[data-m=probe]")!;
  const words = new Intl.Segmenter("th", { granularity: "word" });

  /** ข้อความช่วงต้นที่ลงได้พอดี n บรรทัด — ตัดตรงขอบคำเดียวกับที่เบราว์เซอร์ตัดบรรทัด รอยต่อหน้าจึงเต็มบรรทัด */
  const cut = (text: string, lead: boolean, n: number): [string, string] => {
    const w = [...words.segment(text)].map((s) => s.segment);
    probe.style.textIndent = lead ? "0" : `${m.indent}px`;
    let lo = 1;
    let hi = w.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      probe.textContent = w.slice(0, mid).join("").trimEnd();
      if (probe.getBoundingClientRect().height <= n * m.line + 1) lo = mid;
      else hi = mid - 1;
    }
    while (lo > 1 && (/^[\sๆ]/.test(w[lo]) || w[lo - 1].endsWith("\u2060"))) lo--;
    const a = w.slice(0, lo).join("");
    return [a.trimEnd(), text.slice(a.length).trimStart()];
  };

  /** รูปไม่ถูกตัดขอบ: แนวนอนที่ขึ้นหัวหน้าได้เต็มความกว้างกระดาษ · แนวตั้งมีคำบรรยายอยู่ข้าง ๆ */
  const fit = (p: Photo, top: boolean, k: number): { block: Block & { kind: "photo" }; used: number } => {
    const ar = clamp(p.w / p.h, 0.4, 3);
    const cap = tall.get(`c/${p.id}`) ?? 0;
    const mt = top ? 0 : Math.round(m.line * 0.55);
    if (top && ar >= 1.15) {
      const h = Math.round(Math.min(m.w / ar, m.h * 0.6 * k));
      return { block: { kind: "photo", photo: p, w: m.w, h, look: "bleed", mt }, used: h - m.top + cap };
    }
    if (ar < 0.95) {
      const h = Math.round(Math.min(m.room * 0.58, (m.col * 0.64) / ar) * k);
      return { block: { kind: "photo", photo: p, w: Math.round(h * ar), h, look: "side", mt }, used: h + mt };
    }
    const h = Math.round(Math.min(m.col / ar, m.room * 0.55) * k);
    return { block: { kind: "photo", photo: p, w: Math.round(h * ar), h, look: "column", mt }, used: h + mt + cap };
  };

  /** จัดหนึ่งบท · k = ย่อรูปลงกี่ส่วน */
  const lay = (ch: number, k: number) => {
    const out: Block[][] = [];
    let cur: Block[] = [];
    let left = m.room;
    /** รูปที่ย่อหน้าของมันอยู่ท้ายหน้าพอดี ไปขึ้นหัวหน้าถัดไป ไม่ทิ้งที่ว่างครึ่งหน้า */
    let waiting: Photo[] = [];

    const add = (b: Block, h: number) => {
      cur.push(b);
      left -= h;
    };
    const hang = () => {
      while (waiting.length) {
        const f = fit(waiting[0], cur.length === 0, k);
        if (f.used > left) return;
        waiting = waiting.slice(1);
        add(f.block, f.used);
      }
    };
    const turn = () => {
      if (cur.length) out.push(cur);
      cur = [];
      left = m.room;
      hang();
    };

    for (const s of book.chapters[ch].stories) {
      if (!s.again && s.question) {
        const h = tall.get(`h/${s.id}`) ?? 0;
        // หัวเรื่องห้ามค้างอยู่ท้ายหน้าคนเดียว ต้องมีเนื้อเรื่องตามมาอย่างน้อยสองบรรทัด
        if (cur.length && left < h + m.line * 3.4) turn();
        const mt = cur.length ? Math.round(m.line * 1.15) : 0;
        add({ kind: "head", story: s, mt }, h + mt);
      }
      s.lines.forEach((l, i) => {
        let rest = l.text;
        let lead = i === 0;
        let from = 0;
        for (let part = 0; rest; part++) {
          const mt = cur.length ? Math.round(m.line * (part || cur.at(-1)?.kind === "head" ? 0.3 : 0.28)) : 0;
          let n: number;
          if (part === 0) n = Math.round((tall.get(`l/${lineKey(ch, l)}`) ?? 0) / m.line);
          else {
            probe.style.textIndent = "0";
            probe.textContent = rest;
            n = Math.round(probe.getBoundingClientRect().height / m.line);
          }
          const can = Math.floor((left - mt + 1) / m.line);
          let text = rest;
          let next = "";
          if (n > can) {
            // เหลือที่ไม่ถึงสองบรรทัด หรือตัดแล้วเหลือบรรทัดเดียวไปค้างหน้าถัดไป → ยกไปทั้งก้อน
            const take = n - can === 1 ? can - 1 : can;
            if (take < 2 && cur.length) {
              turn();
              part--;
              continue;
            }
            [text, next] = cut(rest, lead, Math.max(1, take));
            n = Math.max(1, take);
          }
          const to = next ? from + (text.length / l.text.length) : 1;
          const span = l.endMs - l.startMs;
          add(
            { kind: "para", key: `${lineKey(ch, l)}/${part}`, text, lead, clipId: s.clipId, startMs: l.startMs + span * from, endMs: l.startMs + span * to, mt },
            n * m.line + mt,
          );
          from = to;
          lead = true; // ท่อนที่ต่อมาจากหน้าก่อนไม่ร่น
          rest = next;
          if (rest) turn();
        }
        waiting = [...waiting, ...l.photos];
        hang();
      });
      // รูปต้องไม่ข้ามไปอยู่ในเรื่องอื่น
      while (waiting.length) turn();
    }
    if (cur.length) out.push(cur);
    return { out, spare: left / m.room };
  };

  /** รูปที่ได้หน้าเดียวโดด ๆ ขยายเต็มความกว้างกระดาษ แทนที่จะเป็นรูปเล็กกับที่ว่างครึ่งหน้า */
  const solo = (blocks: Block[]): Block[] => {
    const [b] = blocks;
    if (blocks.length > 1 || b.kind !== "photo" || b.look !== "side") return blocks;
    const h = Math.min(m.w / clamp(b.photo.w / b.photo.h, 0.4, 3), m.h - m.bottom - (tall.get(`c/${b.photo.id}`) ?? 0));
    return [{ ...b, mt: 0, look: "page", w: m.w, h: Math.round(h) }];
  };

  const pages: PageOf[] = [{ kind: "cover" }, { kind: "front" }];
  if (book.chapters.length > 1) pages.push({ kind: "contents" });
  book.chapters.forEach((_, ch) => {
    const full = lay(ch, 1);
    // หน้าสุดท้ายของบทเหลือแค่ไม่กี่บรรทัด: ย่อรูปในบทลงนิดเดียวให้จบในหน้าก่อน ถ้าช่วยได้
    const tight = full.spare > 0.7 && full.out.length > 1 ? [0.88, 0.76, 0.66].map((k) => lay(ch, k)).find((t) => t.out.length < full.out.length) : undefined;
    pages.push({ kind: "opener", ch }, ...(tight ?? full).out.map((blocks) => ({ kind: "text" as const, ch, blocks: solo(blocks) })));
  });

  pages.push({ kind: "colophon" });
  // เล่มจริงมีจำนวนหน้าเป็นเลขคู่เสมอ ปกหลังจะได้อยู่หลังแผ่นสุดท้าย
  if (pages.length % 2 === 0) pages.push({ kind: "write" });
  pages.push({ kind: "back" });
  return pages;
}

/** กล่องวัดความสูง ไม่แสดงผล · ใช้ชิ้นส่วนเดียวกับหน้าจริง */
export function Measure({ book, m, mode, ref }: { book: Book; m: Metrics; mode: Mode; ref: React.Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} aria-hidden className="bk-measure" style={{ width: m.col }}>
      {book.chapters.flatMap((c, ch) =>
        c.stories.flatMap((s) => [
          <div key={`h${s.id}`} data-m={`h/${s.id}`}>
            <Head story={s} m={m} mode={mode} url="" />
          </div>,
          ...s.lines.map((l, i) => (
            <p key={`l${s.id}${l.id}`} data-m={`l/${lineKey(ch, l)}`} className="bk-p" style={para(m, i === 0)}>
              {l.text}
            </p>
          )),
          ...s.lines.flatMap((l) =>
            l.photos.map((p) => (
              <div key={`c${p.id}`} data-m={`c/${p.id}`}>
                <Caption text={p.caption} m={m} />
              </div>
            )),
          ),
        ]),
      )}
      <p data-m="probe" className="bk-p" style={para(m, true)} />
    </div>
  );
}

/* ═════════ ชิ้นส่วน ═════════ */

export type Mode = "screen" | "print";

const para = (m: Metrics, lead: boolean): React.CSSProperties => ({ fontSize: m.fs, lineHeight: `${m.line}px`, textIndent: lead ? 0 : m.indent });

function Caption({ text, m }: { text: string; m: Metrics }) {
  return text ? (
    <p className="bk-cap" style={{ fontSize: Math.max(14, m.fs * 0.82), paddingTop: 9, paddingBottom: 5 }}>
      {text}
    </p>
  ) : (
    <div style={{ height: 6 }} />
  );
}

/** หัวเรื่อง: คำถามที่ลูกหลานถาม กับทางไปฟังเสียงท่านตอบ */
function Head({ story, m, mode, url, on, onPlay }: { story: Story; m: Metrics; mode: Mode; url: string; on?: boolean; onPlay?: () => void }) {
  const side = mode === "print" ? 78 : 52;
  return (
    <div className="bk-head" style={{ gridTemplateColumns: `1fr ${side}px`, minHeight: side }}>
      <div>
        <p className="bk-ask" style={{ fontSize: m.fs * 0.94, lineHeight: 1.6 }}>
          <Phrases>{story.question}</Phrases>
        </p>
        {story.audioUrl && (
          <p className="bk-listen" style={{ fontSize: Math.max(14, m.fs * 0.8) }}>
            {mode === "print" ? "สแกนฟังท่านเล่า" : "ฟังท่านเล่า"} {mmss(story.durationMs)}
          </p>
        )}
      </div>
      {!story.audioUrl ? null : mode === "print" ? (
        <QRCodeSVG value={url || "x"} size={side} level="M" marginSize={0} fgColor="#1d160d" />
      ) : (
        <button type="button" onClick={onPlay} aria-label={`${on ? "หยุด" : "ฟังท่านเล่า"}: ${story.question}`} className="bk-play">
          {on ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" className="ml-0.5" />}
        </button>
      )}
    </div>
  );
}

const thaiDate = (iso: string) => new Date(iso).toLocaleDateString("th-TH", { dateStyle: "long", timeZone: "Asia/Bangkok" });

const waveOf = (q: Quote | null, n: number) => q && <Wave of={q} n={n} style={{ height: "100%" }} />;

/* ═════════ หน้ากระดาษหนึ่งหน้า ═════════ */

export type Live = {
  /** ย่อหน้าที่ท่านกำลังพูดอยู่ */
  key: string | null;
  clipId: string | null;
  play: (ch: number, clipId: string, ms: number) => void;
  jump: (page: number) => void;
};

export function Face({
  page,
  no,
  book,
  pages,
  m,
  mode,
  clipUrl,
  twoUp,
  live,
}: {
  page: PageOf;
  no: number;
  book: Book;
  pages: PageOf[];
  m: Metrics;
  mode: Mode;
  /** หน้าเปิดฟังเสียงของเล่มนี้ — ปลายทางของทุก QR */
  clipUrl: string;
  twoUp: boolean;
  live?: Live;
}) {
  const pad: React.CSSProperties = { paddingLeft: m.padX, paddingRight: m.padX, paddingTop: m.top, paddingBottom: m.bottom };
  const chapter = "ch" in page ? book.chapters[page.ch] : null;
  const folio = (
    <p className={clsx("bk-folio", twoUp && (no % 2 ? "bk-folio--l" : "bk-folio--r"))} style={{ left: m.padX, right: m.padX }}>
      <b>{no}</b>
      {chapter && page.kind === "text" && <span>{chapter.title}</span>}
    </p>
  );

  switch (page.kind) {
    case "cover":
      return (
        <BookCover
          name={book.elderName}
          title={book.title}
          photo={book.cover?.url}
          wave={waveOf(book.chapters.find((c) => c.quote)?.quote ?? null, 84)}
        />
      );

    case "front":
      return (
        <div className="pg pg--front" style={pad}>
          <div className="my-auto">
            {book.note ? (
              <>
                <p className="bk-label">จากครอบครัว</p>
                <p className="bk-note" style={{ fontSize: m.fs * 1.04, lineHeight: 1.95 }}>
                  {book.note}
                </p>
                {book.by && <p className="bk-by" style={{ fontSize: m.fs }}>{book.by}</p>}
              </>
            ) : (
              <p className="bk-epi">
                วันที่อยากฟัง
                <br />
                อาจไม่ใช่วันที่ยังได้ฟัง
              </p>
            )}
          </div>
          <div className="bk-how">
            {mode === "print" ? (
              <>
                <QRCodeSVG value={clipUrl} size={78} level="M" marginSize={0} fgColor="#1d160d" />
                <p>
                  <b>เล่มนี้มีเสียง</b>
                  เปิดกล้องมือถือ ส่องลายสี่เหลี่ยมข้างเรื่องไหนก็ได้ แล้วกดฟังท่านเล่าเอง
                </p>
              </>
            ) : (
              <>
                <span className="bk-play" aria-hidden>
                  <Play size={20} fill="currentColor" className="ml-0.5" />
                </span>
                <p>
                  <b>เล่มนี้มีเสียง</b>
                  กดปุ่มนี้หรือกดข้อความตรงไหนก็ได้ แล้วฟังท่านเล่าเอง
                </p>
              </>
            )}
          </div>
          {folio}
        </div>
      );

    case "contents":
      return (
        <div className="pg" style={pad}>
          <h2 className="bk-h2">สารบัญ</h2>
          <ol className="bk-toc">
            {book.chapters.map((c, i) => {
              const at = pages.findIndex((p) => p.kind === "opener" && p.ch === i);
              const talks = c.stories.filter((s) => s.audioUrl && !s.again);
              const row = (
                <>
                  <span className="bk-toc__n">{thaiNum(i + 1)}</span>
                  <span className="bk-toc__t">
                    {c.title}
                    {book.chapters.length < 9 && <small>{talks.length} เรื่อง เสียงยาว {mmss(talks.reduce((n, s) => n + s.durationMs, 0))}</small>}
                  </span>
                  <span className="bk-toc__p">{at}</span>
                </>
              );
              return (
                <li key={c.id}>
                  {live ? (
                    <button type="button" onClick={() => live.jump(at)}>
                      {row}
                    </button>
                  ) : (
                    <div>{row}</div>
                  )}
                </li>
              );
            })}
          </ol>
          {folio}
        </div>
      );

    case "opener": {
      const q = chapter!.quote;
      return (
        <div className="pg pg--opener" style={{ ...pad, paddingTop: m.top * 1.7 }}>
          {book.chapters.length > 1 && <p className="bk-label">บทที่ {thaiNum(page.ch + 1)}</p>}
          <h2 className="bk-title">{chapter!.title}</h2>
          {q && (
            <figure className="bk-quote">
              <blockquote>“{q.text}”</blockquote>
              <div className="bk-quote__wave" style={{ marginLeft: -m.padX, marginRight: -m.padX }}>
                {waveOf(q, 96)}
              </div>
              <figcaption>{book.sample ? "ลายเสียงจากไฟล์ตัวอย่าง" : `ลายเสียงจริงของ${book.elderName} ตอนพูดประโยคนี้`}</figcaption>
            </figure>
          )}
          {folio}
        </div>
      );
    }

    case "text":
      return (
        <div className="pg" style={pad}>
          {page.blocks.map((b, i) => {
            if (b.kind === "head") {
              const s = b.story;
              return (
                <div key={i} style={{ marginTop: b.mt }}>
                  <Head
                    story={s}
                    m={m}
                    mode={mode}
                    url={`${clipUrl}?c=${shortId(s.clipId ?? "")}`}
                    on={live?.clipId === s.clipId}
                    onPlay={() => live?.play(page.ch, s.clipId!, 0)}
                  />
                </div>
              );
            }
            if (b.kind === "photo") {
              const wide = b.look === "bleed" || b.look === "page";
              const img = (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={b.photo.url} alt={b.photo.caption || `รูปในบท${chapter!.title}`} style={{ width: wide ? "100%" : b.w, height: b.h }} />
              );
              return (
                <figure
                  key={i}
                  className={`bk-photo bk-photo--${b.look}`}
                  style={wide ? { marginTop: -m.top, marginLeft: -m.padX, width: m.w + 1 } : { marginTop: b.mt }}
                >
                  {img}
                  <div style={wide ? { padding: `0 ${m.padX}px` } : undefined}>
                    <Caption text={b.photo.caption} m={m} />
                  </div>
                </figure>
              );
            }
            const can = live && b.clipId;
            return (
              <p
                key={i}
                data-audio={can ? "" : undefined}
                onClick={can ? () => live.play(page.ch, b.clipId!, b.startMs) : undefined}
                className={clsx("bk-p", can && "bk-p--can", live?.key === b.key && "bk-p--on")}
                style={{ ...para(m, b.lead), marginTop: b.mt }}
              >
                {b.text}
              </p>
            );
          })}
          {folio}
        </div>
      );

    case "colophon":
      return (
        <div className="pg pg--front" style={pad}>
          <div className="my-auto">
            <p className="bk-label">ที่มาของเล่มนี้</p>
            <dl className="bk-facts">
              <div>
                <dt>ผู้เล่า</dt>
                <dd>{book.elderName}</dd>
              </div>
              {book.from && book.to && (
                <div>
                  <dt>อัดเสียง</dt>
                  <dd>{thaiDate(book.from) === thaiDate(book.to) ? thaiDate(book.from) : `${thaiDate(book.from)} ถึง ${thaiDate(book.to)}`}</dd>
                </div>
              )}
              <div>
                <dt>เสียงในเล่ม</dt>
                <dd>
                  {book.talks} เรื่อง ราว {book.minutes} นาที
                </dd>
              </div>
            </dl>
            <p className="bk-fine">
              AI ช่วยถอดเสียงและเรียบเรียงให้อ่านรื่น ทุกย่อหน้าอ้างถ้อยคำที่{book.elderName}พูดจริง และครอบครัวอ่านทวนก่อนเป็นเล่ม
            </p>
            {book.sample && <p className="bk-fine">เล่มนี้เป็นเล่มตัวอย่าง ใช้เสียงทดสอบและภาพประกอบ</p>}
          </div>
          {folio}
        </div>
      );

    case "write":
      return (
        <div className="pg" style={pad}>
          <h2 className="bk-h2">บันทึกของครอบครัว</h2>
          <div className="bk-lines" />
          {folio}
        </div>
      );

    case "back":
      return (
        <div className="pg pg--back">
          <div className="bk-back">
            <QRCodeSVG value={clipUrl} size={Math.round(m.w * 0.3)} level="M" marginSize={0} fgColor="#1d160d" />
            <p>
              <b>ฟังเสียงของ{book.elderName}</b>
              {clipUrl.replace(/^https?:\/\//, "")}
            </p>
          </div>
          <p className="bk-back__mark">เล่าไว้</p>
        </div>
      );
  }
}
