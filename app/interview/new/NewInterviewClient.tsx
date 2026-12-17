"use client";

/**
 * หน้าเริ่มเก็บเรื่อง — ขั้นแรกของเส้นทาง demo
 *
 * สองอย่างที่หน้านี้ทำพร้อมกัน:
 *
 * 1. ความยินยอมของท่าน — เลือกได้ 2 แบบ
 *    ยืนยันเป็นข้อความ (ค่าเริ่มต้น: บางบ้านท่านไม่สะดวกอัดเสียง) หรือให้ท่านพูดตอบเอง (หลักฐานแน่นที่สุด)
 *    /api/session ปฏิเสธถ้าไม่มีอย่างใดอย่างหนึ่ง → ข้ามไม่ได้แม้แต่ตอน demo
 *    ประโยคขอความยินยอมใช้ชื่อท่านและคำแทนตัวของคนถามจริง ไม่ใช่ "หนู/ยาย/คะ" ตายตัว
 *
 * 2. เก็บข้อมูล persona 2 ข้อ (ภาค + ความถี่ที่ได้กลับไปเจอท่าน)
 *    mentor บอกว่า "พอเรามีหน้าลูกค้าชัด เลยทำให้เรารู้ว่าลูกค้าต้องการอะไร"
 *    → ให้ตัวสินค้าเก็บข้อมูลนั้นเองตั้งแต่ผู้ใช้คนแรก ดีกว่าเดาใส่สไลด์
 */

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, Mic, Square, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  Label,
  Notice,
  inputClass,
  LiveWaveform,
} from "@/components/ui";
import AudioPlayer from "@/components/AudioPlayer";
import { fmtBytes, fmtDuration, useRecorder } from "@/lib/recorder";
import { Page } from "@/components/layout";
import type { Region, Topic, VisitFrequency } from "@/lib/types";
import { postJson } from "@/lib/api";

const REGIONS: { id: Region; label: string }[] = [
  { id: "central", label: "ภาคกลาง" },
  { id: "north", label: "ภาคเหนือ" },
  { id: "northeast", label: "ภาคอีสาน" },
  { id: "south", label: "ภาคใต้" },
];

const FREQ: { id: VisitFrequency; label: string }[] = [
  { id: "together", label: "อยู่บ้านเดียวกัน" },
  { id: "weekly", label: "ทุกสัปดาห์" },
  { id: "monthly", label: "เดือนละครั้ง" },
  { id: "fewTimesAYear", label: "ปีละไม่กี่ครั้ง" },
];

/** ความสัมพันธ์เป็นปุ่มให้เลือก — คำนี้เอาไปใช้ต่อในประโยคขอความยินยอมได้ทันที */
const KIN = ["ยาย", "ตา", "ย่า", "ปู่", "แม่", "พ่อ"] as const;
const OTHER = "อื่น ๆ";

/** คำแทนตัวของคนที่ถาม — คนถามอาจเป็นผู้ชาย ไม่ใช่ "หนู…คะ" เสมอ */
const SPEAKER = {
  nu: { me: "หนู", stmt: "นะคะ", ask: "ไหมคะ", label: "หนู … ค่ะ" },
  phom: { me: "ผม", stmt: "นะครับ", ask: "ไหมครับ", label: "ผม … ครับ" },
  // ลูกวัย 45–60 ถามพ่อแม่ ไม่เรียกตัวเองว่า "หนู" แล้ว และ "นะ/ไหม" ใช้ได้ทั้งชายหญิง
  luk: { me: "ลูก", stmt: "นะ", ask: "ไหม", label: "ลูก … นะ" },
  chan: { me: "ฉัน", stmt: "นะ", ask: "ไหม", label: "ฉัน … นะ" },
} as const;
type Speaker = keyof typeof SPEAKER;

function consentScript(who: string, sp: Speaker): string[] {
  const { me, stmt, ask } = SPEAKER[sp];
  return [
    `เดี๋ยว${me}จะอัดเสียงที่${who}เล่าเก็บไว้${stmt}`,
    `เสียงจะถูกส่งให้ AI ช่วยถอดเป็นข้อความ แล้วเรียบเรียงเป็นหนังสือของ${who}`,
    `${who}ดูได้ แก้ได้ และบอกให้ลบทิ้งได้ทุกเมื่อ`,
    `${who}ยินยอมให้${me}อัด${ask}`,
  ];
}

const PROVINCES =
  "กรุงเทพมหานคร กระบี่ กาญจนบุรี กาฬสินธุ์ กำแพงเพชร ขอนแก่น จันทบุรี ฉะเชิงเทรา ชลบุรี ชัยนาท ชัยภูมิ ชุมพร เชียงราย เชียงใหม่ ตรัง ตราด ตาก นครนายก นครปฐม นครพนม นครราชสีมา นครศรีธรรมราช นครสวรรค์ นนทบุรี นราธิวาส น่าน บึงกาฬ บุรีรัมย์ ปทุมธานี ประจวบคีรีขันธ์ ปราจีนบุรี ปัตตานี พระนครศรีอยุธยา พะเยา พังงา พัทลุง พิจิตร พิษณุโลก เพชรบุรี เพชรบูรณ์ แพร่ ภูเก็ต มหาสารคาม มุกดาหาร แม่ฮ่องสอน ยโสธร ยะลา ร้อยเอ็ด ระนอง ระยอง ราชบุรี ลพบุรี ลำปาง ลำพูน เลย ศรีสะเกษ สกลนคร สงขลา สตูล สมุทรปราการ สมุทรสงคราม สมุทรสาคร สระแก้ว สระบุรี สิงห์บุรี สุโขทัย สุพรรณบุรี สุราษฎร์ธานี สุรินทร์ หนองคาย หนองบัวลำภู อ่างทอง อำนาจเจริญ อุดรธานี อุตรดิตถ์ อุทัยธานี อุบลราชธานี".split(
    " ",
  );

const choice = (on: boolean) =>
  `inline-flex min-h-12 items-center justify-center rounded-xl border px-4 transition ${
    on
      ? "border-gold-400 bg-gold-400/15 text-earth-900"
      : "border-paper-300 text-earth-700 hover:border-gold-400"
  }`;

/** หัวของกล่องที่พับไว้ — หน้าตาเดียวกันทุกอัน มีลูกศรบอกว่ากดกางได้ */
function FoldHead({ title, hint }: { title: string; hint: string }) {
  return (
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3">
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-earth-900">{title}</span>
        <span className="block text-sm text-earth-700">{hint}</span>
      </span>
      <ChevronDown size={18} className="shrink-0 text-earth-500 transition group-open:rotate-180" aria-hidden />
    </summary>
  );
}

export default function NewInterviewClient({
  topics,
  needsLogin,
}: {
  topics: Topic[];
  needsLogin: boolean;
}) {
  const router = useRouter();
  const rec = useRecorder();

  const [elderName, setElderName] = useState("");
  const [kin, setKin] = useState<string>("ยาย");
  const [otherKin, setOtherKin] = useState("");
  // null = อื่น ๆ / ไม่แน่ใจ (ไม่ส่งภาคไป ดีกว่าเดาผิดแล้วป้ายผิดในข้อมูลภาษาถิ่น)
  const [region, setRegion] = useState<Region | null>(null);
  const [province, setProvince] = useState("");
  const [pickedSpeaker, setSpeaker] = useState<Speaker | null>(null);
  const [method, setMethod] = useState<"written" | "voice">("written");
  const [agreed, setAgreed] = useState(false);
  const [visitFrequency, setVisitFrequency] =
    useState<VisitFrequency>("fewTimesAYear");
  const [topic, setTopic] = useState(topics[0]?.id ?? "childhood");
  /** เลือกหัวข้อมาจากหน้าหลักแล้ว ไม่ต้องกางชิปทั้ง 11 อันให้เลือกซ้ำ (กินไปหนึ่งจอบนมือถือ) */
  const [topicsOpen, setTopicsOpen] = useState(true);
  const chosenTopic = topics.find((t) => t.id === topic);
  /*
   * ความยินยอมเพิ่ม 2 ข้อ — แยกจากเสียงยินยอม และ "ไม่ติ๊กไว้ก่อน" โดยตั้งใจ
   * ไม่ติ๊กก็ใช้งานได้ครบทุกอย่าง สองข้อนี้เป็นเรื่องการเอาข้อมูลไปใช้ต่อเท่านั้น
   */
  const [researchConsent, setResearchConsent] = useState(false);
  const [audioTrainingConsent, setAudioTrainingConsent] = useState(false);

  /*
   * รับหัวข้อที่เลือกมาจากหน้าหลัก (?topic=...) แล้วเลือกให้เลย
   * ชิปหัวข้อบนหน้าหลักจะได้เป็นทางลัดจริง ไม่ใช่ปุ่มประดับ
   * อ่านจาก window แทน useSearchParams เพราะตัวหลังบังคับให้ห่อ Suspense ทั้งหน้า
   */
  useEffect(() => {
    const want = new URLSearchParams(window.location.search).get("topic");
    if (want && topics.some((t) => t.id === want)) {
      setTopic(want);
      setTopicsOpen(false);
    }
  }, [topics]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // ยังไม่ได้เลือกเอง: ถามพ่อแม่ขึ้นต้นด้วย "ลูก" ถามปู่ย่าตายายขึ้นต้นด้วย "หนู"
  const speaker = pickedSpeaker ?? (kin === "แม่" || kin === "พ่อ" ? "luk" : "nu");
  const relation = kin === OTHER ? otherKin.trim() : kin;
  // เรียกท่านด้วยชื่อที่กรอก (ตาคมสัน) ถ้ายังไม่กรอกใช้คำเรียก (ตา) ถ้าไม่มีเลยใช้ "ท่าน"
  const who = elderName.trim() || relation || "ท่าน";
  const script = consentScript(who, speaker);
  const consentUrl = rec.blob ? URL.createObjectURL(rec.blob) : null;
  const hasConsent = method === "voice" ? rec.blob !== null : agreed;
  const missing = [
    !elderName.trim() && "ใส่ชื่อที่เรียกท่าน",
    !hasConsent && (method === "voice" ? "อัดคำตอบของท่าน" : "ติ๊กยืนยันว่าท่านยินยอม"),
  ].filter(Boolean) as string[];
  const ready = missing.length === 0;

  async function submit() {
    if (!ready) return;
    setBusy(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.set("elderName", elderName.trim());
      fd.set("relation", relation);
      fd.set("topic", topic);
      if (region) fd.set("region", region);
      if (province.trim()) fd.set("province", province.trim());
      fd.set("visitFrequency", visitFrequency);
      if (method === "voice" && rec.blob) {
        fd.set("consentAudio", rec.blob, "consent.webm");
      } else {
        fd.set("consentMethod", "written");
        fd.set("consentAgreed", "1");
        fd.set("consentText", script.join("\n"));
      }
      if (researchConsent) fd.set("researchConsent", "1");
      if (audioTrainingConsent) fd.set("audioTrainingConsent", "1");

      const json = await postJson<{ session: { id: string } }>("/api/session", {
        method: "POST",
        body: fd,
      });
      router.push(`/interview/${json.session.id}?topic=${topic}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
      setBusy(false);
    }
  }

  return (
    <Page width="form">
      <Link
        href={needsLogin ? "/" : "/library"}
        className="mb-8 inline-flex items-center gap-1.5 text-sm text-earth-700 hover:text-earth-900"
      >
        <ArrowLeft size={15} /> กลับ
      </Link>

      <h1 className="font-serif text-3xl text-earth-900">เริ่มเก็บเรื่องของท่าน</h1>
      <p className="mt-2 text-earth-700">ใส่ชื่อท่าน ขอความยินยอม แล้วเริ่มได้เลย</p>

      {needsLogin && (
        <div className="mt-5">
          <Notice tone="warn">
            ยังไม่ได้เข้าสู่ระบบ — เรื่องที่อัดจะไม่อยู่ในคลังของคุณ{" "}
            <Link
              href="/login?next=/interview/new"
              className="font-medium underline underline-offset-4"
            >
              เข้าสู่ระบบก่อน
            </Link>{" "}
            จะได้กลับมาฟังและทำหนังสือต่อได้
          </Notice>
        </div>
      )}

      {/* ── ขั้น 1 ── */}
      <Card className="mt-8">
        <h2 className="mb-5 flex items-center gap-2 text-lg text-earth-900">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-gold-400 text-sm font-bold text-paper-50">
            1
          </span>
          ท่านคือใคร
        </h2>

        <div className="space-y-5">
          <div>
            <Label>ท่านเป็นอะไรกับคุณ</Label>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {[...KIN, OTHER].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKin(k)}
                  className={`${choice(kin === k)} whitespace-nowrap !px-2`}
                >
                  {k}
                </button>
              ))}
            </div>
            {kin === OTHER && (
              <input
                className={`${inputClass} mt-2`}
                value={otherKin}
                onChange={(e) => setOtherKin(e.target.value)}
                placeholder="เช่น ทวด ป้า ลุง น้า"
                aria-label="ท่านเป็นอะไรกับคุณ"
                maxLength={30}
              />
            )}
          </div>

          <div>
            <Label>เรียกท่านว่าอะไร</Label>
            <input
              className={inputClass}
              value={elderName}
              onChange={(e) => setElderName(e.target.value)}
              placeholder={`${kin === OTHER ? otherKin || "ยาย" : kin}สมจิต`}
            />
            <p className="mt-1.5 text-xs text-earth-500">
              ชื่อนี้ขึ้นบนปกหนังสือ และใช้ในประโยคขอความยินยอมข้างล่าง
            </p>
          </div>

          <div>
            <Label>{topicsOpen ? "อยากเริ่มจากหัวข้อไหน" : "หัวข้อที่เลือกไว้"}</Label>
            <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="หัวข้อ">
              {!topicsOpen && (
                <button
                  type="button"
                  onClick={() => setTopicsOpen(true)}
                  className={`${choice(true)} gap-2 whitespace-nowrap !rounded-full`}
                >
                  {chosenTopic?.icon} {chosenTopic?.title}
                  <span className="text-gold-600 underline underline-offset-4">เปลี่ยน</span>
                </button>
              )}
              {topicsOpen && topics.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTopic(t.id)}
                  role="radio"
                  aria-checked={topic === t.id}
                  className={`${choice(topic === t.id)} whitespace-nowrap !rounded-full`}
                >
                  {t.icon} {t.title}
                </button>
              ))}
            </div>
          </div>

          {/*
           * ข้อมูลเสริม — ไม่จำเป็นต่อการเริ่ม จึงพับไว้ ไม่ให้หน้าดูเหมือนแบบฟอร์มยาว
           * (ผู้ใช้บอกว่าต้องเตรียมเยอะเกินไปก่อนจะได้อัด)
           */}
          <details className="group rounded-xl border border-paper-300 bg-paper-100 px-4 py-3">
            <FoldHead title="ข้อมูลเพิ่มเติม" hint="ไม่บังคับ · สำเนียง จังหวัด" />
            <div className="mt-4 space-y-5">
              <div>
                <Label>ท่านพูดสำเนียงภาคไหน</Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {REGIONS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRegion(r.id)}
                      className={choice(region === r.id)}
                    >
                      {r.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setRegion(null)}
                    className={`${choice(region === null)} col-span-2 sm:col-span-1`}
                  >
                    อื่น ๆ / ไม่แน่ใจ
                  </button>
                </div>
                <input
                  className={`${inputClass} mt-2`}
                  list="provinces"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  placeholder="จังหวัดบ้านเกิดของท่าน (ไม่บังคับ)"
                  aria-label="จังหวัดบ้านเกิดของท่าน ไม่บังคับ"
                  maxLength={60}
                />
                <datalist id="provinces">
                  {PROVINCES.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
                <p className="mt-1.5 text-xs text-earth-500">
                  ช่วยให้ AI ถอดเสียงสำเนียงของท่านได้แม่นขึ้น ไม่แสดงในหนังสือ
                </p>
              </div>

              <div>
                <Label>ปกติได้กลับไปเจอท่านบ่อยแค่ไหน</Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {FREQ.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setVisitFrequency(f.id)}
                      className={choice(visitFrequency === f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-earth-500">
                  ใช้ดูว่าเล่าไว้ช่วยครอบครัวที่อยู่ห่างกันได้แค่ไหน เพื่อปรับแอปให้เหมาะ
                  ไม่แสดงในหนังสือ
                </p>
              </div>
            </div>
          </details>
        </div>
      </Card>

      {/* ── ขั้น 2 ── */}
      <Card className="mt-5">
        <h2 className="mb-2 flex items-center gap-2 text-lg text-earth-900">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-gold-400 text-sm font-bold text-paper-50">
            2
          </span>
          ขอความยินยอมจาก{who}
        </h2>
        <p className="mb-4 text-sm text-earth-700">
          อ่าน 4 ประโยคนี้ให้{who}ฟัง —{" "}
          <strong className="text-earth-900">ข้ามขั้นนี้ไม่ได้</strong>{" "}
          เพราะเรื่องของท่านต้องเริ่มจากการที่ท่านอนุญาตเอง
        </p>

        <div
          className="mb-3 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="คุณเรียกตัวเองว่า"
        >
          <span className="w-full text-sm text-earth-700 sm:w-auto">คุณเรียกตัวเองว่า</span>
          {(Object.keys(SPEAKER) as Speaker[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setSpeaker(k)}
              className={choice(speaker === k)}
            >
              {SPEAKER[k].label}
            </button>
          ))}
        </div>

        <ol className="mb-6 space-y-2 rounded-xl border border-paper-300 bg-paper-200 p-4">
          {script.map((line, i) =>
            i === 3 ? (
              // ประโยคสำคัญที่สุด: ตัวหนาสีเข้มบนพื้นเด่น ไม่ใช่สีทองจาง ๆ ที่อ่านยาก
              <li
                key={i}
                className="-mx-2 flex gap-3 rounded-lg bg-gold-200 px-2 py-2 text-lg font-semibold text-earth-900"
              >
                <span className="shrink-0 tabular-nums">{i + 1}.</span>
                <span>{line}</span>
              </li>
            ) : (
              <li key={i} className="flex gap-3 text-earth-800">
                <span className="shrink-0 tabular-nums text-earth-500">
                  {i + 1}.
                </span>
                <span>{line}</span>
              </li>
            ),
          )}
        </ol>

        <p className="mb-2 text-earth-800">{who}ตอบรับแบบไหน</p>
        <div
          className="mb-5 grid gap-2 sm:grid-cols-2"
          role="radiogroup"
          aria-label="วิธียืนยันความยินยอม"
        >
          {(
            [
              ["written", "ยืนยันเป็นข้อความ", "คุณติ๊กยืนยันแทน หลังท่านตอบตกลงแล้ว"],
              ["voice", "อัดเสียงคำตอบของท่าน", "หลักฐานชัดที่สุด ฟังย้อนได้ว่าท่านตกลงเอง"],
            ] as const
          ).map(([id, title, hint]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={method === id}
              onClick={() => setMethod(id)}
              className={`${choice(method === id)} flex-col !items-start py-3 text-left`}
            >
              <span className="font-medium text-earth-900">{title}</span>
              <span className="text-sm text-earth-500">{hint}</span>
            </button>
          ))}
        </div>

        {method === "written" ? (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-paper-300 bg-paper-50 p-4 text-earth-900">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 shrink-0 accent-ink-800"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            <span>
              {SPEAKER[speaker].me}อ่านให้{who}ฟังครบแล้ว และ{who}ตอบตกลง
              <span className="block text-sm text-earth-500">
                ระบบเก็บข้อความนี้ไว้เป็นหลักฐาน พร้อมวันและเวลา
              </span>
            </span>
          </label>
        ) : rec.state !== "done" ? (
          <div className="space-y-3">
            {rec.state === "recording" && (
              <LiveWaveform level={rec.level} active />
            )}
            {rec.state === "recording" ? (
              <Button variant="danger" className="w-full" onClick={rec.stop}>
                <Square size={16} /> หยุดอัด ·{" "}
                <span className="tabular-nums">{fmtDuration(rec.ms)}</span>
              </Button>
            ) : (
              <Button className="w-full" onClick={rec.start}>
                <Mic size={16} /> อัดคำตอบของ{who}
              </Button>
            )}
            <label className="block cursor-pointer text-center text-sm text-earth-700 underline decoration-paper-400 hover:text-earth-900">
              หรืออัปโหลดไฟล์เสียงที่อัดไว้
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) =>
                  e.target.files?.[0] && rec.useFile(e.target.files[0])
                }
              />
            </label>
          </div>
        ) : (
          <div className="space-y-3">
            {consentUrl && (
              <AudioPlayer
                src={consentUrl}
                clipId="consent"
                label={`คำยินยอมของ${who}`}
              />
            )}
            <div className="flex items-center gap-3 text-sm text-earth-700">
              <span>{rec.blob ? fmtBytes(rec.blob.size) : ""}</span>
              <Button variant="quiet" size="sm" onClick={rec.reset}>
                <Trash2 size={14} /> อัดใหม่
              </Button>
            </div>
          </div>
        )}

        {rec.error && (
          <div className="mt-4">
            <Notice tone="warn">{rec.error}</Notice>
          </div>
        )}

        <details className="group mt-6 rounded-xl border border-paper-300 bg-paper-100 px-4 py-3">
          <FoldHead title="ช่วยเราพัฒนาแอป" hint="ไม่บังคับ · ไม่ติ๊กก็ใช้ได้ครบ" />
          <fieldset className="mt-3">
            <legend className="sr-only">ความยินยอมเพิ่มเติม ไม่บังคับ</legend>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl p-2 text-earth-800 hover:bg-paper-200">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0 accent-ink-800"
                checked={researchConsent}
                onChange={(e) => setResearchConsent(e.target.checked)}
              />
              <span>
                ยอมให้ทีมงานเล่าไว้อ่านเรื่องที่ท่านเล่า เพื่อช่วยปรับปรุงแอปและงานวิจัย
                <span className="block text-sm text-earth-500">
                  ทีมจะไม่เปิดเผยชื่อท่าน และทุกครั้งที่มีคนเปิดอ่านจะถูกบันทึกไว้
                </span>
              </span>
            </label>
            <label className="mt-1 flex cursor-pointer items-start gap-3 rounded-xl p-2 text-earth-800 hover:bg-paper-200">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0 accent-ink-800"
                checked={audioTrainingConsent}
                onChange={(e) => setAudioTrainingConsent(e.target.checked)}
              />
              <span>
                ยอมให้ใช้เสียงของท่านช่วยสอน AI ให้ฟังภาษาถิ่นเข้าใจขึ้น
                <span className="block text-sm text-earth-500">
                  ใช้เฉพาะคำที่ครอบครัวแก้ให้ถูก ถอนความยินยอมได้ด้วยการลบคลิป
                </span>
              </span>
            </label>
          </fieldset>
        </details>
      </Card>

      {err && (
        <div className="mt-5">
          <Notice tone="error">{err}</Notice>
        </div>
      )}

      {/* ปุ่มเต็มความกว้าง ข้อความบอกสิ่งที่ยังขาดอยู่ใต้ปุ่ม ไม่ใช่ข้าง ๆ ที่โดนบีบจนอ่านยากบนมือถือ */}
      <div className="mt-6">
        <Button
          size="lg"
          className="w-full"
          disabled={!ready || busy}
          onClick={submit}
        >
          {busy ? "กำลังเริ่ม…" : "เริ่มสัมภาษณ์"}
        </Button>
        {!ready && (
          <p className="mt-2 text-center text-sm text-earth-500">
            ยังต้อง{missing.join(" และ")}
          </p>
        )}
      </div>
    </Page>
  );
}
