import { glueEnd } from "@/lib/thai";

/** แสดงเอกสารยินยอมจากข้อความล้วน — ตัวเดียวกันทั้งตอนอ่านก่อนเซ็นและตอนเปิดดูฉบับที่เซ็นแล้ว */
export default function ConsentText({ text }: { text: string }) {
  return text.split("\n").map(glueEnd).map((line, i) => {
    const head = line.match(/^(\d+)\. (.*)$/);
    if (head)
      return (
        <h3 key={i} className="mt-7 flex gap-2.5 font-serif text-xl text-earth-900">
          <span className="tabular-nums">{head[1]}.</span> {head[2]}
        </h3>
      );
    if (line.startsWith("- "))
      return (
        <p key={i} className="mt-1.5 flex gap-2.5 pl-1 text-earth-800">
          <span aria-hidden className="mt-[0.8em] h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500" /> {line.slice(2)}
        </p>
      );
    return (
      <p key={i} className="mt-2 text-earth-800">
        {line}
      </p>
    );
  });
}
