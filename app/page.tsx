import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { getContactUrl } from "@/lib/store";
import LandingClient from "./LandingClient";

/**
 * หน้าแรก — ทำหน้าที่เป็นป้อมยามอย่างเดียว
 *
 * ปัญหาที่แก้: ก่อนหน้านี้ล็อกอินแล้วกดโลโก้หรือพิมพ์ laowai-th.vercel.app
 * ยังเจอหน้าขายของอยู่ ทั้งที่คน ๆ นั้นตัดสินใจสมัครไปแล้ว
 * มันทำให้เว็บสับสนว่าตัวเองเป็นหน้าขายของหรือเป็นเครื่องมือ
 * และทำให้คนที่ล็อกอินแล้วต้องหาทางเข้าคลังความทรงจำเอง
 *
 * ล็อกอินแล้ว → เข้าคลังความทรงจำเลย
 * ยังไม่ล็อกอิน → เห็นหน้าขายของตามเดิม
 *
 * ⚠️ ตัวหน้าขายของย้ายไปอยู่ LandingClient.tsx เพราะมันเป็น client component
 * (ใช้ framer-motion และ three.js) จึงเช็กสถานะล็อกอินฝั่ง server ในไฟล์เดียวกันไม่ได้
 * ไฟล์นี้จึงต้องเป็น server component บาง ๆ ที่ห่ออีกที
 */
export default async function Home() {
  const user = await currentUser();
  if (user) redirect("/library");

  return <LandingClient contactUrl={await getContactUrl()} />;
}
