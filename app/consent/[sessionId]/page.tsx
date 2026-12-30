import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Page } from "@/components/layout";
import ConsentText from "@/components/ConsentText";
import { getConsent, getSession } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { CONSENT_TITLE, EXTRA_CONSENTS } from "@/lib/consent";
import ConsentActions from "./ConsentActions";

export const metadata = { title: "เอกสารยินยอม — เล่าไว้", robots: { index: false } };
export const dynamic = "force-dynamic";

/** เอกสารที่ท่านเซ็นไว้ เปิดดู พิมพ์ และถอนได้ — การถอนต้องง่ายเท่ากับตอนให้ */
export default async function ConsentPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  if (!(await currentUser())) redirect(`/login?next=${encodeURIComponent(`/consent/${sessionId}`)}`);
  const session = await getSession(sessionId);
  if (!session) notFound();
  const doc = await getConsent(sessionId);
  // ผู้เล่าที่เพิ่มก่อนมีระบบเซ็น มีแค่ข้อความหรือเสียงที่ตอบตกลงไว้
  const text = doc?.document ?? session.consentText;
  const when = new Date(doc?.createdAt ?? session.createdAt).toLocaleString("th-TH", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  });
  const extras = EXTRA_CONSENTS.filter((x) => session[x.key]);

  return (
    <Page width="read">
      <Link href={`/library?who=${sessionId}`} className="no-print mb-5 inline-flex min-h-11 items-center gap-1.5 text-earth-700 hover:text-earth-900">
        <ArrowLeft size={18} /> หน้าหลัก
      </Link>

      <article className="app-card p-6 text-[1.05rem] sm:p-10">
        <h1 className="font-serif text-[1.7rem] leading-snug text-earth-900 sm:text-[2.1rem]">{CONSENT_TITLE}</h1>
        {doc && <p className="mt-1 text-sm text-earth-500">ฉบับ {doc.version}</p>}
        {text && <ConsentText text={text} />}
        {extras.map((x) => (
          <p key={x.key} className="mt-2 pl-1 text-earth-800">
            ยินยอมเพิ่ม: {x.label}
          </p>
        ))}
        {session.consentAudioUrl && <audio controls src={session.consentAudioUrl} className="mt-5 w-full" />}

        <footer className="mt-9 flex flex-wrap items-end gap-6 border-t-2 border-earth-900 pt-6">
          {doc?.signatureUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={doc.signatureUrl} alt={`ลายเซ็นของ${session.elderName}`} className="h-28 max-w-full rounded-xl border border-paper-300 bg-white object-contain px-3" />
          )}
          {doc?.photoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={doc.photoUrl} alt="รูปที่แนบเป็นหลักฐาน" className="h-40 max-w-full rounded-xl object-cover" />
          )}
          <p className="text-earth-800">
            <strong className="block font-serif text-xl text-earth-900">{session.elderName}</strong>
            {when} น.
          </p>
        </footer>
      </article>

      <ConsentActions sessionId={sessionId} elder={session.elderName} extras={extras.map((x) => ({ key: x.key, label: x.label }))} />
    </Page>
  );
}
