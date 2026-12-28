import { redirect } from "next/navigation";
import { listSessionsOfUser, listTopics, myProfile } from "@/lib/store";
import { hasSupabase } from "@/lib/env";
import { currentUser } from "@/lib/supabase/server";
import { isSpeaker } from "@/lib/speaker";
import NewInterviewClient from "./NewInterviewClient";
import WhoFirst from "./WhoFirst";

// อ่านชุดคำถามทุกครั้ง ไม่งั้น build จะอบหน้านี้เป็นไฟล์นิ่ง แล้วคำถามที่ทีมแก้จะไม่ขึ้นจนกว่าจะ deploy ใหม่
export const dynamic = "force-dynamic";

/**
 * บนเว็บจริงต้องล็อกอินก่อนเสมอ — อัดไปทั้งบ่ายแล้วหาเรื่องในคลังไม่เจอเจ็บกว่าล็อกอินก่อนหนึ่งครั้ง
 * และกันคนนอกยิงไฟล์เสียงเข้ามาเผาโควตา AI · โหมดสาธิตไม่มีระบบล็อกอิน จึงผ่านได้
 */
export default async function NewInterviewPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; new?: string }>;
}) {
  const sp = await searchParams;
  const topicId = typeof sp.topic === "string" ? sp.topic : undefined;
  const user = await currentUser();
  if (!user && hasSupabase()) {
    const here = topicId ? `/interview/new?topic=${encodeURIComponent(topicId)}` : "/interview/new";
    redirect(`/login?next=${encodeURIComponent(here)}`);
  }

  const topics = await listTopics();
  const elders = user && !sp.new ? await listSessionsOfUser(user.id) : [];
  if (elders.length > 0) return <WhoFirst elders={elders} topic={topics.find((t) => t.id === topicId)} />;

  const speaker = (await myProfile())?.speaker;
  return (
    <NewInterviewClient
      topics={topics}
      homeHref={user ? "/library" : "/"}
      defaultSpeaker={isSpeaker(speaker) ? speaker : null}
    />
  );
}
