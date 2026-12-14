"use client";

import { getBallBadge } from "@/frontend/formatters";
import { Ball } from "@/frontend/types";

export function BallBadge({ ball }: { ball: Ball }) {
  const { label, tone } = getBallBadge(ball);

  const toneClasses: Record<typeof tone, string> = {
    dot: "border-zinc-200 bg-zinc-100 text-zinc-600",
    run: "border-zinc-300 bg-white text-zinc-900",
    four: "border-[#166534] bg-[#f0fdf4] text-[#14532d] font-bold",
    six: "border-[#14532d] bg-[#14532d] text-white font-bold",
    wicket: "border-red-700 bg-red-700 text-white font-bold",
    extra: "border-zinc-300 bg-zinc-50 text-zinc-700 font-medium",
  };

  return (
    <span
      title={ball.commentary ?? undefined}
      className={`inline-flex h-7 min-w-[1.85rem] items-center justify-center rounded-sm border px-1.5 text-xs tabular-nums ${toneClasses[tone]}`}
    >
      {label}
    </span>
  );
}
