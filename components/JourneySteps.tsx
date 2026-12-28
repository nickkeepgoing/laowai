import { Check } from "lucide-react";
import clsx from "clsx";
import { STEPS } from "@/lib/journey";

/** แถบ 4 ขั้น บอกว่าอยู่ตรงไหนของเส้นทาง · at = ขั้นที่กำลังทำ (0–3), 4 = ครบแล้ว */
export default function JourneySteps({ at, className }: { at: number; className?: string }) {
  return (
    <ol className={clsx("grid grid-cols-4", className)} aria-label="ขั้นตอนทั้งหมด">
      {STEPS.map((s, i) => {
        const done = i < at;
        const now = i === at;
        return (
          <li key={s} aria-current={now ? "step" : undefined} className="relative isolate flex flex-col items-center text-center">
            {i > 0 && (
              <span
                aria-hidden
                className={clsx("absolute top-[0.8rem] right-[calc(50%+1.05rem)] h-0.5 w-[calc(100%-2.1rem)] rounded-full", i <= at ? "bg-gold-400" : "bg-paper-400")}
              />
            )}
            <span
              className={clsx(
                "relative grid h-7 w-7 place-items-center rounded-full text-sm font-semibold",
                done && "bg-gold-400 text-earth-900",
                now && "bg-paper-50 text-earth-900 ring-[3px] ring-gold-400",
                !done && !now && "bg-paper-300 text-earth-700",
              )}
            >
              {done ? <Check size={15} strokeWidth={3} aria-hidden /> : i + 1}
            </span>
            <span className={clsx("mt-1.5 text-sm leading-tight", now ? "font-semibold text-earth-900" : "text-earth-700")}>
              {s}
              {done && <span className="sr-only"> เสร็จแล้ว</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
