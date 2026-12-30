"use client";

/**
 * เพิ่มผู้เล่าคนใหม่ — ชื่อท่านกับเอกสารยินยอมเท่านั้น แล้วเข้าหน้าอัดเลย
 * เรื่องที่จะคุยเลือกในหน้าอัด ข้อมูลเสริมพับไว้ ไม่มีค่าที่เดาแทนผู้ใช้
 */

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronDown } from "lucide-react";
import { Button, Label, inputClass } from "@/components/ui";
import { Page } from "@/components/layout";
import ConsentDialog, { type SignedConsent } from "@/components/ConsentDialog";
import { CONSENT_VERSION } from "@/lib/consent";
import { postJson } from "@/lib/api";
import type { Region, VisitFrequency } from "@/lib/types";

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

const KIN = ["ยาย", "ตา", "ย่า", "ปู่", "แม่", "พ่อ"] as const;
const OTHER = "อื่น ๆ";

const PROVINCES =
  "กรุงเทพมหานคร กระบี่ กาญจนบุรี กาฬสินธุ์ กำแพงเพชร ขอนแก่น จันทบุรี ฉะเชิงเทรา ชลบุรี ชัยนาท ชัยภูมิ ชุมพร เชียงราย เชียงใหม่ ตรัง ตราด ตาก นครนายก นครปฐม นครพนม นครราชสีมา นครศรีธรรมราช นครสวรรค์ นนทบุรี นราธิวาส น่าน บึงกาฬ บุรีรัมย์ ปทุมธานี ประจวบคีรีขันธ์ ปราจีนบุรี ปัตตานี พระนครศรีอยุธยา พะเยา พังงา พัทลุง พิจิตร พิษณุโลก เพชรบุรี เพชรบูรณ์ แพร่ ภูเก็ต มหาสารคาม มุกดาหาร แม่ฮ่องสอน ยโสธร ยะลา ร้อยเอ็ด ระนอง ระยอง ราชบุรี ลพบุรี ลำปาง ลำพูน เลย ศรีสะเกษ สกลนคร สงขลา สตูล สมุทรปราการ สมุทรสงคราม สมุทรสาคร สระแก้ว สระบุรี สิงห์บุรี สุโขทัย สุพรรณบุรี สุราษฎร์ธานี สุรินทร์ หนองคาย หนองบัวลำภู อ่างทอง อำนาจเจริญ อุดรธานี อุตรดิตถ์ อุทัยธานี อุบลราชธานี".split(
    " ",
  );

/** จุดเริ่มเรื่องที่เลือกมาจากหน้าหลัก ส่งต่อให้หน้าอัดเฉย ๆ */
export type StartWith = { topic?: string; title?: string };

export default function NewInterviewClient({
  homeHref,
  recorder,
  start,
}: {
  homeHref: string;
  /** ชื่อคนที่บันทึก ขึ้นในเอกสารยินยอม */
  recorder: string;
  start: StartWith;
}) {
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);
  const [elderName, setElderName] = useState("");
  const [kin, setKin] = useState<string>("ยาย");
  const [otherKin, setOtherKin] = useState("");
  const [region, setRegion] = useState<Region | "">("");
  const [province, setProvince] = useState("");
  const [visitFrequency, setVisitFrequency] = useState<VisitFrequency | "">("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const relation = kin === OTHER ? otherKin.trim() : kin;
  const name = elderName.trim();

  async function submit(c: SignedConsent) {
    setBusy(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.set("elderName", name);
      fd.set("relation", relation);
      fd.set("topic", start.topic ?? "");
      if (region) fd.set("region", region);
      if (province.trim()) fd.set("province", province.trim());
      if (visitFrequency) fd.set("visitFrequency", visitFrequency);
      fd.set("consentVersion", CONSENT_VERSION);
      fd.set("consentAgreed", "1");
      if (c.signature) fd.set("signature", c.signature, "signature.png");
      if (c.photo) fd.set("photo", c.photo, "photo.jpg");
      if (c.extra.researchConsent) fd.set("researchConsent", "1");
      if (c.extra.audioTrainingConsent) fd.set("audioTrainingConsent", "1");
      const { session } = await postJson<{ session: { id: string } }>("/api/session", { method: "POST", body: fd });
      const q = new URLSearchParams(Object.entries(start).filter(([, v]) => v) as [string, string][]);
      router.push(`/interview/${session.id}${q.size ? `?${q}` : ""}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
      setBusy(false);
    }
  }

  return (
    <Page width="form">
      <Link href={homeHref} className="mb-5 inline-flex min-h-11 items-center gap-1.5 text-earth-700 hover:text-earth-900">
        <ArrowLeft size={18} /> กลับ
      </Link>
      <h1 className="font-serif text-[2rem] leading-snug text-earth-900 sm:text-[2.6rem]">ใครเป็นคนเล่า</h1>

      <form
        className="mt-7 space-y-7"
        onSubmit={(e) => {
          e.preventDefault();
          if (name) setOpen(true);
          else nameRef.current?.focus();
        }}
      >
        <div role="radiogroup" aria-label="ท่านเป็นอะไรกับคุณ" className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {[...KIN, OTHER].map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kin === k}
              onClick={() => setKin(k)}
              className={`min-h-14 rounded-2xl border-2 text-lg whitespace-nowrap transition ${
                kin === k
                  ? "border-gold-500 bg-gold-200 font-semibold text-earth-900"
                  : "border-paper-300 bg-paper-50 text-earth-800 hover:border-gold-400"
              }`}
            >
              {k}
            </button>
          ))}
        </div>
        {kin === OTHER && (
          <input
            className={inputClass}
            value={otherKin}
            onChange={(e) => setOtherKin(e.target.value)}
            placeholder="เช่น ทวด ป้า ลุง น้า"
            aria-label="ท่านเป็นอะไรกับคุณ"
            maxLength={30}
          />
        )}

        <label className="block">
          <Label>เรียกท่านว่า</Label>
          <input
            ref={nameRef}
            className={`${inputClass} text-xl`}
            value={elderName}
            onChange={(e) => setElderName(e.target.value)}
            placeholder={`${kin === OTHER ? otherKin || "ยาย" : kin}สมจิต`}
            maxLength={80}
            required
          />
        </label>

        <details className="group border-t border-paper-300 pt-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-lg text-earth-700 hover:text-earth-900">
            บ้านเกิดและสำเนียง
            <ChevronDown size={18} className="transition group-open:rotate-180" aria-hidden />
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <select className={inputClass} aria-label="สำเนียงของท่าน" value={region} onChange={(e) => setRegion(e.target.value as Region)}>
              <option value="">สำเนียง</option>
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
            <input
              className={inputClass}
              list="provinces"
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              placeholder="จังหวัดบ้านเกิด"
              aria-label="จังหวัดบ้านเกิดของท่าน"
              maxLength={60}
            />
            <datalist id="provinces">
              {PROVINCES.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <select
              className={`${inputClass} sm:col-span-2`}
              aria-label="ได้เจอท่านบ่อยแค่ไหน"
              value={visitFrequency}
              onChange={(e) => setVisitFrequency(e.target.value as VisitFrequency)}
            >
              <option value="">ได้เจอท่านบ่อยแค่ไหน</option>
              {FREQ.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </details>

        <Button size="lg" type="submit" className="w-full">
          อ่านเอกสารยินยอม <ArrowRight size={20} />
        </Button>
      </form>

      <ConsentDialog
        key={name}
        open={open}
        elder={name}
        recorder={recorder}
        busy={busy}
        error={err}
        onClose={() => setOpen(false)}
        onSigned={submit}
      />
    </Page>
  );
}
