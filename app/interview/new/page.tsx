import { listTopics } from "@/lib/store";
import NewInterviewClient from "./NewInterviewClient";

/**
 * โหลดชุดคำถามฝั่ง server แล้วส่งให้หน้าฟอร์ม
 * แยกออกมาเพราะชุดคำถามย้ายไปอยู่ในฐานข้อมูลแล้ว (ทีมงานแก้ได้ที่ /admin/questions)
 * ส่วนฟอร์มกับการอัดเสียงยังต้องอยู่ฝั่ง browser เหมือนเดิม
 */
export default async function NewInterviewPage() {
  return <NewInterviewClient topics={await listTopics()} />;
}
