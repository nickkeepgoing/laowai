"use client";

/**
 * เพิ่ม/เอาออกจากทีม
 *
 * ไม่ส่งอีเมลเชิญจากระบบ เพราะทีมคุยกันใน LINE อยู่แล้ว และอีเมลจากเว็บใหม่มักตกไปอยู่ใน spam
 * เพิ่มอีเมลแล้วได้ข้อความพร้อมลิงก์ไปวางใน LINE ได้เลย คนนั้นล็อกอินด้วยอีเมลเดียวกันก็เข้าได้ทันที
 */

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Copy, UserPlus } from "lucide-react";
import { Button, inputClass } from "@/components/ui";
import { fmtDate } from "@/lib/analytics";
import type { TeamMember } from "@/lib/types";

async function post(body: object) {
  const res = await fetch("/api/admin/team", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "บันทึกไม่สำเร็จ");
  return json as { exists?: boolean };
}

export default function TeamManager({
  owners,
  members,
  me,
  canManage,
}: {
  owners: string[];
  members: TeamMember[];
  me: string;
  canManage: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [invited, setInvited] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);

  const invite = invited
    ? `ชวนมาช่วยดูแลระบบเล่าไว้ค่ะ เข้าสู่ระบบด้วยอีเมล ${invited} ที่ลิงก์นี้ได้เลย\n${location.origin}/login?next=/admin`
    : "";

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const addr = email.trim().toLowerCase();
      await post({ action: "add", email: addr });
      setInvited(addr);
      setCopied(false);
      setEmail("");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เพิ่มไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function remove(addr: string) {
    setBusy(true);
    setErr(null);
    try {
      await post({ action: "remove", email: addr });
      setConfirm(null);
      if (invited === addr) setInvited(null);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เอาออกไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {canManage ? (
        <form onSubmit={add} className="app-card p-5 sm:p-6">
          <h2 className="font-serif text-2xl text-earth-900">ชวนคนเข้าทีม</h2>
          <p className="mt-1 text-earth-700">ใส่อีเมลที่เขาใช้เข้าสู่ระบบเล่าไว้ (อีเมล Google ของเขา)</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              required
              autoComplete="off"
              className={`${inputClass} min-w-0 flex-1`}
              placeholder="name@gmail.com"
              aria-label="อีเมลของคนที่จะชวน"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" disabled={busy || !email.trim()}>
              <UserPlus size={18} aria-hidden /> เพิ่มเข้าทีม
            </Button>
          </div>

          {invited && (
            <div role="status" className="mt-5 rounded-2xl border border-verified-400/50 bg-verified-400/10 p-4">
              <p className="font-medium text-earth-900">
                <Check size={18} className="mr-1 inline text-verified-600" aria-hidden />
                เพิ่ม {invited} แล้ว ส่งข้อความนี้ให้เขาได้เลย
              </p>
              <p className="mt-2 whitespace-pre-wrap rounded-xl bg-paper-50 px-3 py-2 text-earth-800">{invite}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={async () => {
                    await navigator.clipboard.writeText(invite);
                    setCopied(true);
                  }}
                >
                  {copied ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}
                  {copied ? "คัดลอกแล้ว" : "คัดลอกข้อความ"}
                </Button>
                <a
                  href={`https://line.me/R/share?text=${encodeURIComponent(invite)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-12 items-center rounded-2xl bg-[#06C755] px-5 font-medium text-white transition hover:brightness-95"
                >
                  ส่งทาง LINE
                </a>
              </div>
            </div>
          )}
        </form>
      ) : (
        <p className="rounded-2xl bg-paper-200 px-4 py-3 text-earth-800">
          อยากชวนใครเพิ่ม ให้บอกเจ้าของระบบ ({owners.join(", ") || "—"}) เป็นคนเพิ่ม
        </p>
      )}

      {err && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
          {err}
        </p>
      )}

      <section className="app-card p-5 sm:p-6">
        <h2 className="font-serif text-2xl text-earth-900">คนในทีมตอนนี้</h2>
        <ul className="mt-4 divide-y divide-paper-200">
          {owners.map((o) => (
            <li key={o} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
              <span className="min-w-0 flex-1 break-all text-lg text-earth-900">
                {o}
                {o === me && <span className="ml-2 text-sm text-earth-500">(คุณ)</span>}
              </span>
              <span className="rounded-full bg-ink-800 px-3 py-1 text-sm text-paper-50">เจ้าของระบบ</span>
            </li>
          ))}
          {members.map((m) => (
            <li key={m.email} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
              <div className="min-w-0 flex-1">
                <p className="break-all text-lg text-earth-900">
                  {m.email}
                  {m.email === me && <span className="ml-2 text-sm text-earth-500">(คุณ)</span>}
                </p>
                <p className="text-sm text-earth-500">
                  ทีมงาน · เพิ่มโดย {m.addedBy} · {fmtDate(m.createdAt)}
                </p>
              </div>
              {canManage &&
                (confirm === m.email ? (
                  <div className="flex gap-2">
                    <Button size="sm" variant="danger" disabled={busy} onClick={() => remove(m.email)}>
                      ยืนยัน เอาออก
                    </Button>
                    <Button size="sm" variant="quiet" onClick={() => setConfirm(null)}>
                      ยกเลิก
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setConfirm(m.email)}>
                    เอาออกจากทีม
                  </Button>
                ))}
            </li>
          ))}
        </ul>
        {members.length === 0 && <p className="mt-2 text-earth-500">ยังไม่ได้ชวนใครเพิ่ม</p>}
      </section>
    </div>
  );
}
