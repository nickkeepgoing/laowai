"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import Avatar from "@/components/Avatar";
import { SPEAKER, type Speaker } from "@/lib/speaker";

/** การ์ดโปรไฟล์: กดรูปเพื่อเปลี่ยน แก้ชื่อแล้วกดบันทึก — แบบเดียวกับแอปที่ผู้ใช้คุ้น */
export default function ProfileForm({
  name,
  email,
  avatar,
  speaker,
}: {
  name: string;
  email: string;
  avatar: string | null;
  speaker: Speaker | null;
}) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(name);
  const [saved, setSaved] = useState(name);
  const [me, setMe] = useState(speaker);
  const [photo, setPhoto] = useState(avatar);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const send = async (fd: FormData, okText: string) => {
    setBusy(true);
    setMsg(null);
    const r = await fetch("/api/account", { method: "POST", body: fd });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: j.error ?? "บันทึกไม่สำเร็จ" });
    // แก้ชื่อค้างไว้แล้วไปกดอย่างอื่น ชื่อที่พิมพ์ต้องไม่หาย
    if (fd.has("name")) setValue(j.name);
    setSaved(j.name);
    setMe(j.speaker ?? null);
    setPhoto(j.avatar);
    setMsg({ ok: true, text: okText });
    router.refresh(); // ให้รูปบนแถบบนเปลี่ยนตามทันที
  };

  return (
    <section className="mt-6 rounded-3xl border border-paper-300 bg-paper-50 p-6 shadow-[0_14px_34px_-22px_rgba(60,45,28,0.3)]">
      <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
        <button
          type="button"
          onClick={() => file.current?.click()}
          disabled={busy}
          aria-label="เปลี่ยนรูปโปรไฟล์"
          className="group relative rounded-full"
        >
          <Avatar name={saved} src={photo} size={96} />
          <span className="absolute right-0 bottom-0 grid h-9 w-9 place-items-center rounded-full border-2 border-paper-50 bg-gold-400 text-earth-900 transition group-hover:bg-gold-300">
            <Camera size={16} />
          </span>
        </button>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            if (f.size > 2 * 1024 * 1024) return setMsg({ ok: false, text: "รูปใหญ่เกิน 2 MB" });
            const fd = new FormData();
            fd.set("photo", f);
            void send(fd, "เปลี่ยนรูปแล้ว");
          }}
        />
        <div className="min-w-0">
          <p className="text-xl font-semibold text-earth-900">{saved}</p>
          <p className="text-earth-500">{email}</p>
          {photo && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const fd = new FormData();
                fd.set("removePhoto", "1");
                void send(fd, "เอารูปออกแล้ว");
              }}
              className="mt-1 text-sm text-earth-500 underline-offset-2 hover:underline"
            >
              เอารูปออก
            </button>
          )}
        </div>
      </div>

      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData();
          fd.set("name", value);
          void send(fd, "บันทึกชื่อแล้ว");
        }}
      >
        <label htmlFor="display-name" className="text-sm font-medium text-earth-700">
          ให้เราเรียกคุณว่าอะไร
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="display-name"
            value={value}
            maxLength={60}
            required
            onChange={(e) => setValue(e.target.value)}
            className="min-h-12 min-w-0 flex-1 rounded-xl border border-paper-300 bg-paper-50 px-4 text-earth-900 outline-none focus:border-gold-400 focus:ring-2 focus:ring-gold-200"
          />
          <button
            type="submit"
            disabled={busy || !value.trim() || value.trim() === saved}
            className="min-h-12 rounded-2xl btn-warm px-5 font-medium transition disabled:opacity-50"
          >
            {busy ? "กำลังบันทึก…" : "บันทึก"}
          </button>
        </div>
      </form>

      <fieldset className="mt-6">
        <legend className="text-sm font-medium text-earth-700">คุณเรียกตัวเองกับท่านว่า</legend>
        <p className="text-sm text-earth-500">ใช้ในคำขออนุญาตที่อ่านให้ท่านฟัง ไม่เลือกก็ได้</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {(Object.keys(SPEAKER) as Speaker[]).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={me === k}
              disabled={busy}
              onClick={() => {
                const fd = new FormData();
                fd.set("speaker", k);
                void send(fd, "บันทึกแล้ว");
              }}
              className={`min-h-12 rounded-full border px-4 transition ${
                me === k
                  ? "border-gold-400 bg-gold-200 font-medium text-earth-900"
                  : "border-paper-400 text-earth-800 hover:border-gold-400"
              }`}
            >
              {SPEAKER[k].label}
            </button>
          ))}
        </div>
      </fieldset>

      {msg && (
        <p role="status" className={`mt-3 text-sm ${msg.ok ? "text-verified-600" : "text-red-600"}`}>
          {msg.text}
        </p>
      )}
    </section>
  );
}
