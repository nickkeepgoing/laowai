import { redirect } from "next/navigation";
import { listSessionsOfUser, listTopics, myProfile } from "@/lib/store";
import { hasSupabase } from "@/lib/env";
import { currentUser } from "@/lib/supabase/server";
import { cleanTitle } from "@/lib/journey";
import NewInterviewClient from "./NewInterviewClient";
import WhoFirst from "./WhoFirst";

export const dynamic = "force-dynamic";

/**
 * บนเว็บจริงต้องล็อกอินก่อนเสมอ — อัดไปทั้งบ่ายแล้วหาเรื่องในคลังไม่เจอเจ็บกว่าล็อกอินก่อนหนึ่งครั้ง
 * และกันคนนอกยิงไฟล์เสียงเข้ามาเผาโควตา AI · โหมดสาธิตไม่มีระบบล็อกอิน จึงผ่านได้
 */
export default async function NewInterviewPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; title?: string; new?: string }>;
}) {
  const sp = await searchParams;
  const title = cleanTitle(sp.title);
  const topic = title ? undefined : (await listTopics()).find((t) => t.id === sp.topic);
  const start = { topic: topic?.id, title };
  const q = new URLSearchParams(Object.entries(start).filter(([, v]) => v) as [string, string][]).toString();

  const user = await currentUser();
  if (!user && hasSupabase()) redirect(`/login?next=${encodeURIComponent(`/interview/new${q && `?${q}`}`)}`);

  const elders = user && !sp.new ? await listSessionsOfUser(user.id) : [];
  if (elders.length > 0) return <WhoFirst elders={elders} about={topic?.title ?? title} topicId={topic?.id} query={q} />;

  return <NewInterviewClient homeHref={user ? "/library" : "/"} recorder={(await myProfile())?.name ?? ""} start={start} />;
}
