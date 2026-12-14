"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AcceptInvite({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const accept = async () => {
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/invite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setBusy(false);
      return setErr(j.error ?? "รับคำเชิญไม่สำเร็จ");
    }
    router.push("/admin");
    router.refresh();
  };

  return (
    <>
      <button
        type="button"
        onClick={accept}
        disabled={busy}
        className="mt-6 min-h-13 w-full rounded-full bg-ink-800 px-6 font-medium text-paper-50 transition hover:bg-ink-700 disabled:opacity-60"
      >
        {busy ? "กำลังเข้าทีม…" : "ยอมรับคำเชิญ"}
      </button>
      {err && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {err}
        </p>
      )}
    </>
  );
}
