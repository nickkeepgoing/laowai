"use client";

/**
 * ฟอร์มเดียวสำหรับทุกเรื่องของรหัสผ่าน: เข้าสู่ระบบ · สมัคร · ลืมรหัส · ตั้งรหัสใหม่
 * ผิดแล้วบอกตรงนั้นเลยโดยไม่โหลดหน้าใหม่ อีเมลที่พิมพ์ไว้จึงไม่หาย และไม่ไปโผล่ใน URL
 */

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { Button, inputClass, Label, Notice } from "@/components/ui";
import { WaveBars } from "@/components/layout";
import { postJson } from "@/lib/api";

export type Mode = "in" | "up" | "forgot" | "set";

const TEXT: Record<Mode, { title: string; button: string }> = {
  in: { title: "เข้าสู่ระบบ", button: "เข้าสู่ระบบ" },
  up: { title: "สมัครบัญชี", button: "สมัคร" },
  forgot: { title: "ตั้งรหัสผ่านใหม่", button: "ส่งลิงก์ไปที่อีเมล" },
  set: { title: "ตั้งรหัสผ่านใหม่", button: "บันทึกรหัสผ่าน" },
};

const link = "inline-flex min-h-11 items-center font-medium text-gold-600 underline underline-offset-4";

export default function LoginForm({
  start = "in",
  next,
  me = "",
  problem,
  children,
}: {
  start?: Mode;
  next: string;
  /** อีเมลของคนที่ล็อกอินอยู่ (หน้าเปลี่ยนรหัสผ่าน) */
  me?: string;
  /** ข้อผิดพลาดที่ติดมาจาก Google หรือลิงก์ในอีเมล */
  problem?: string;
  /** ปุ่ม Google อยู่เหนือฟอร์มเฉพาะตอนเข้าสู่ระบบและสมัคร */
  children?: React.ReactNode;
}) {
  const [mode, setMode] = useState(start);
  const [email, setEmail] = useState(me);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(problem);
  const [sent, setSent] = useState(false);

  const turn = (m: Mode) => {
    setMode(m);
    setErr(undefined);
    setPassword("");
    setSent(false);
  };

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setErr(undefined);
    try {
      const r = await postJson<{ go?: string; sent?: boolean }>("/auth/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: mode, email, password, next }),
      });
      // โหลดใหม่ทั้งหน้า แถบบนจะได้รู้ว่าล็อกอินแล้ว
      if (r.go) return window.location.assign(r.go);
      setSent(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ทำไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
    setBusy(false);
  }

  if (sent)
    return (
      <div role="status">
        <MailCheck size={44} strokeWidth={1.5} className="text-gold-600" />
        <h1 className="mt-4 font-serif text-[2rem] leading-snug text-earth-900">เปิดอีเมลแล้วกดลิงก์</h1>
        <p className="mt-3 text-lg text-earth-700">
          ส่งไปที่ <strong className="break-all text-earth-900">{email}</strong> แล้ว
          <br />
          ถ้าไม่เห็น ลองดูในจดหมายขยะ
        </p>
        {err && (
          <div className="mt-5" role="alert">
            <Notice tone="error">{err}</Notice>
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-x-6">
          <button type="button" className={link} disabled={busy} onClick={() => submit()}>
            {busy ? "กำลังส่ง…" : "ส่งอีกครั้ง"}
          </button>
          {!me && (
            <button type="button" className={link} onClick={() => turn("in")}>
              กลับไปเข้าสู่ระบบ
            </button>
          )}
        </div>
      </div>
    );

  const choosing = mode === "up" || mode === "set";
  return (
    <div>
      {mode === "forgot" && !me ? (
        <button type="button" onClick={() => turn("in")} className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-earth-700 hover:text-earth-900">
          <ArrowLeft size={18} /> เข้าสู่ระบบ
        </button>
      ) : (
        <WaveBars className="mb-3" />
      )}
      <h1 className="font-serif text-[2.2rem] leading-snug text-earth-900 sm:text-[2.6rem]" style={{ fontWeight: 700 }}>
        {TEXT[mode].title}
      </h1>

      {err && (
        <div className="mt-5" role="alert">
          <Notice tone="error">{err}</Notice>
        </div>
      )}

      {(mode === "in" || mode === "up") && children}

      <form onSubmit={submit} className="mt-6 space-y-5">
        {me ? (
          // ให้ตัวจำรหัสผ่านของเครื่องรู้ว่ารหัสนี้เป็นของอีเมลไหน
          <p className="text-lg text-earth-700">
            บัญชี <strong className="break-all text-earth-900">{me}</strong>
            <input type="hidden" name="username" autoComplete="username" value={me} readOnly />
          </p>
        ) : (
          <label className="block">
            <Label>อีเมล</Label>
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@gmail.com"
              className={`${inputClass} min-h-14 text-lg`}
            />
          </label>
        )}

        {mode !== "forgot" && (
          <div>
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="password">
                <Label>{choosing ? "ตั้งรหัสผ่าน" : "รหัสผ่าน"}</Label>
              </label>
              {mode === "in" && (
                <button type="button" onClick={() => turn("forgot")} className={link}>
                  ลืมรหัสผ่าน
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="password"
                type={show ? "text" : "password"}
                name="password"
                required
                minLength={choosing ? 8 : undefined}
                maxLength={72}
                autoComplete={choosing ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={choosing ? "อย่างน้อย 8 ตัว" : undefined}
                className={`${inputClass} min-h-14 pr-14 text-lg`}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? "ซ่อนรหัสผ่าน" : "ดูรหัสผ่าน"}
                className="absolute inset-y-0 right-0 grid w-14 place-items-center text-earth-700 hover:text-earth-900"
              >
                {show ? <EyeOff size={21} /> : <Eye size={21} />}
              </button>
            </div>
          </div>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <Loader2 size={20} className="animate-spin" />}
          {TEXT[mode].button}
        </Button>
      </form>

      {(mode === "in" || mode === "up") && (
        <p className="mt-4 text-center text-earth-700">
          {mode === "in" ? "ยังไม่มีบัญชี" : "มีบัญชีแล้ว"}{" "}
          <button type="button" onClick={() => turn(mode === "in" ? "up" : "in")} className={link}>
            {mode === "in" ? "สมัครบัญชี" : "เข้าสู่ระบบ"}
          </button>
        </p>
      )}
      {me && (
        <p className="mt-4 text-center">
          <Link href="/account" className={link}>
            กลับหน้าบัญชี
          </Link>
        </p>
      )}
    </div>
  );
}
