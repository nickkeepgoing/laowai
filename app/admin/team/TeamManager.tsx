"use client";

/**
 * จัดการทีม — ทางหลักคือ "ลิงก์เชิญ" ส่งทาง LINE ได้ทันที ไม่ต้องรู้อีเมลของอีกฝ่าย
 * เพิ่มด้วยอีเมลยังมีไว้ให้ (พับไว้) สำหรับคนที่รู้อีเมล Google ของเขาอยู่แล้ว
 *
 * สิทธิ์มีสองระดับ:
 *   เจ้าของ — ทำได้ทุกอย่าง รวมถึงเชิญ/เอาออก/เปลี่ยนสิทธิ์คนอื่น
 *   แอดมิน  — ใช้หน้าดูแลระบบได้ แต่จัดการทีมไม่ได้
 */

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Copy, Link2, UserPlus, X } from "lucide-react";
import { Button, inputClass } from "@/components/ui";
import { fmtDate } from "@/lib/analytics";
import type { AdminInvite, AdminRole, TeamMember } from "@/lib/types";

async function post(body: object) {
  const res = await fetch("/api/admin/team", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "บันทึกไม่สำเร็จ");
  return json as { exists?: boolean; url?: string };
}

const ROLE: Record<AdminRole, string> = { owner: "เจ้าของ", admin: "แอดมิน" };

function RolePicker({
  value,
  onChange,
}: {
  value: AdminRole;
  onChange: (r: AdminRole) => void;
}) {
  return (
    <div
      className="inline-flex rounded-full border border-paper-300 bg-paper-100 p-1"
      role="radiogroup"
      aria-label="สิทธิ์"
    >
      {(["admin", "owner"] as const).map((r) => (
        <button
          key={r}
          type="button"
          role="radio"
          aria-checked={value === r}
          onClick={() => onChange(r)}
          className={`min-h-10 rounded-full px-4 text-sm transition ${value === r ? "bg-ink-800 text-paper-50" : "text-earth-700 hover:bg-paper-200"}`}
        >
          {ROLE[r]}
        </button>
      ))}
    </div>
  );
}

export default function TeamManager({
  owners,
  members,
  invites,
  me,
  canManage,
}: {
  owners: string[];
  members: TeamMember[];
  invites: AdminInvite[];
  me: string;
  canManage: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [inviteRole, setInviteRole] = useState<AdminRole>("admin");
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [email, setEmail] = useState("");
  const [emailRole, setEmailRole] = useState<AdminRole>("admin");
  const [added, setAdded] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  async function run(
    body: object,
    after?: (r: Awaited<ReturnType<typeof post>>) => void,
  ) {
    setBusy(true);
    setErr(null);
    try {
      const r = await post(body);
      after?.(r);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  const message = link
    ? `ชวนมาช่วยดูแลระบบเล่าไว้ (สิทธิ์${ROLE[inviteRole]}) กดลิงก์นี้แล้วเข้าสู่ระบบได้เลย ลิงก์ใช้ได้ครั้งเดียว ภายใน 7 วัน\n${link}`
    : "";

  return (
    <div className="space-y-6">
      {canManage ? (
        <section className="app-card p-5 sm:p-6">
          <h2 className="font-serif text-2xl text-earth-900">เชิญคนเข้าทีม</h2>
          <p className="mt-1 text-earth-700">
            สร้างลิงก์แล้วส่งทาง LINE คนที่ได้ลิงก์ล็อกอินแล้วกดยอมรับก็เข้าทีมได้เลย
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <RolePicker
              value={inviteRole}
              onChange={(r) => {
                setInviteRole(r);
                setLink(null);
              }}
            />
            <Button
              disabled={busy}
              onClick={() =>
                run({ action: "invite", role: inviteRole }, (r) => {
                  setLink(r.url ?? null);
                  setCopied(false);
                })
              }
            >
              <Link2 size={18} aria-hidden /> สร้างลิงก์เชิญ
            </Button>
          </div>
          <p className="mt-2 text-sm text-earth-700">
            {inviteRole === "owner"
              ? "เจ้าของมีสิทธิ์เท่าคุณ เชิญ เอาออก และเปลี่ยนสิทธิ์คนอื่นได้"
              : "แอดมินดูตัวเลข แก้คำถาม ตรวจคำถิ่น และส่งออกข้อมูลวิจัยได้ แต่จัดการทีมไม่ได้"}
          </p>

          {link && (
            <div
              role="status"
              className="mt-5 rounded-2xl border border-verified-400/50 bg-verified-400/10 p-4"
            >
              <p className="whitespace-pre-wrap break-all rounded-xl bg-paper-50 px-3 py-2 text-earth-800">
                {message}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={`https://line.me/R/share?text=${encodeURIComponent(message)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-12 items-center rounded-2xl bg-[#06C755] px-5 font-medium text-white transition hover:brightness-95"
                >
                  ส่งทาง LINE
                </a>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={async () => {
                    await navigator.clipboard.writeText(message);
                    setCopied(true);
                  }}
                >
                  {copied ? (
                    <Check size={17} aria-hidden />
                  ) : (
                    <Copy size={17} aria-hidden />
                  )}
                  {copied ? "คัดลอกแล้ว" : "คัดลอก"}
                </Button>
              </div>
            </div>
          )}

          <details className="mt-6 border-t border-paper-300 pt-4">
            <summary className="cursor-pointer text-earth-700">
              หรือเพิ่มด้วยอีเมล Google ของเขา
            </summary>
            <form
              className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center"
              onSubmit={(e) => {
                e.preventDefault();
                const addr = email.trim().toLowerCase();
                void run(
                  { action: "add", email: addr, role: emailRole },
                  () => {
                    setAdded(addr);
                    setEmail("");
                  },
                );
              }}
            >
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
              <RolePicker value={emailRole} onChange={setEmailRole} />
              <Button type="submit" disabled={busy || !email.trim()}>
                <UserPlus size={18} aria-hidden /> เพิ่ม
              </Button>
            </form>
            {added && (
              <p className="mt-2 text-sm text-verified-600">
                เพิ่ม {added} แล้ว เขาล็อกอินด้วยอีเมลนี้ก็เข้า /admin ได้เลย
              </p>
            )}
          </details>
        </section>
      ) : (
        <p className="rounded-2xl bg-paper-200 px-4 py-3 text-earth-800">
          อยากชวนใครเพิ่ม ให้บอกเจ้าของทีมเป็นคนเชิญ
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
            <li
              key={o}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3"
            >
              <span className="min-w-0 flex-1 break-all text-lg text-earth-900">
                {o}
                {o === me && (
                  <span className="ml-2 text-sm text-earth-500">(คุณ)</span>
                )}
              </span>
              <span className="rounded-full bg-ink-800 px-3 py-1 text-sm text-paper-50">
                เจ้าของหลัก
              </span>
            </li>
          ))}
          {members.map((m) => {
            const role = m.role ?? "admin";
            return (
              <li
                key={m.email}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="break-all text-lg text-earth-900">
                    {m.email}
                    {m.email === me && (
                      <span className="ml-2 text-sm text-earth-500">(คุณ)</span>
                    )}
                  </p>
                  <p className="text-sm text-earth-500">
                    เพิ่มโดย {m.addedBy} · {fmtDate(m.createdAt)}
                  </p>
                </div>
                {canManage ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <RolePicker
                      value={role}
                      onChange={(r) =>
                        r !== role &&
                        run({ action: "role", email: m.email, role: r })
                      }
                    />
                    {confirm === m.email ? (
                      <>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={busy}
                          onClick={() =>
                            run({ action: "remove", email: m.email }, () =>
                              setConfirm(null),
                            )
                          }
                        >
                          ยืนยัน เอาออก
                        </Button>
                        <Button
                          size="sm"
                          variant="quiet"
                          onClick={() => setConfirm(null)}
                        >
                          ยกเลิก
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setConfirm(m.email)}
                      >
                        เอาออก
                      </Button>
                    )}
                  </div>
                ) : (
                  <span className="rounded-full bg-paper-200 px-3 py-1 text-sm text-earth-800">
                    {ROLE[role]}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {members.length === 0 && (
          <p className="mt-2 text-earth-500">ยังไม่ได้ชวนใครเพิ่ม</p>
        )}
      </section>

      {canManage && invites.length > 0 && (
        <section className="app-card p-5 sm:p-6">
          <h2 className="font-serif text-xl text-earth-900">
            ลิงก์เชิญที่ยังไม่มีคนใช้
          </h2>
          <ul className="mt-3 divide-y divide-paper-200">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="text-earth-900">
                    {ROLE[i.role]} · หมดอายุ {fmtDate(i.expiresAt)}
                  </p>
                  <p className="truncate text-sm text-earth-500" title={i.createdBy}>
                    โดย {i.createdBy}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => run({ action: "revoke", id: i.id })}
                >
                  <X size={15} aria-hidden /> ยกเลิกลิงก์
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
