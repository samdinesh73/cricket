"use client";

/* eslint-disable @next/next/no-img-element */

export function TeamThumb({
  name,
  shortName,
  color,
  imageUrl,
  size = "md",
}: {
  name: string;
  shortName: string;
  color: string;
  imageUrl?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const dim =
    size === "sm"
      ? "h-6 w-6 text-[10px]"
      : size === "lg"
      ? "h-11 w-11 text-xs"
      : "h-8 w-8 text-[11px]";

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className={`${dim} shrink-0 rounded-md border border-zinc-200 bg-white object-cover`}
      />
    );
  }

  return (
    <span
      className={`${dim} inline-flex shrink-0 items-center justify-center rounded-md font-bold text-white`}
      style={{ backgroundColor: color }}
    >
      {shortName.slice(0, 3)}
    </span>
  );
}

export function PlayerThumb({
  name,
  imageUrl,
  size = "sm",
}: {
  name: string;
  imageUrl?: string | null;
  size?: "xs" | "sm" | "md";
}) {
  const dim =
    size === "xs"
      ? "h-5 w-5 text-[9px]"
      : size === "md"
      ? "h-10 w-10 text-xs"
      : "h-7 w-7 text-[10px]";

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className={`${dim} shrink-0 rounded-md border border-zinc-200 bg-white object-cover`}
      />
    );
  }

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <span
      className={`${dim} inline-flex shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-zinc-100 font-semibold text-zinc-600`}
    >
      {initials || "P"}
    </span>
  );
}
