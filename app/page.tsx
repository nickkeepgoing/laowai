import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { getContactUrl, listTopics } from "@/lib/store";
import Landing from "./Landing";

/**
 * ล็อกอินแล้วเข้าหน้าหลักเลย ไม่ต้องเจอหน้าแนะนำซ้ำ · ยังไม่ล็อกอินเห็นหน้าแนะนำ
 */
export default async function Home() {
  if (await currentUser()) redirect("/library");
  const [topics, contactUrl] = await Promise.all([listTopics(), getContactUrl()]);
  return <Landing topics={topics} contactUrl={contactUrl} />;
}
