import React from "react";

/** Abstract cover art: layered gradients, a fine grid and a large faint glyph. Nothing to download. */
const PALETTES = [
  { a: "#0ea5e9", b: "#4f46e5", c: "#22d3ee" }, // cyan to indigo
  { a: "#8b5cf6", b: "#c026d3", c: "#6366f1" }, // violet to fuchsia
  { a: "#f59e0b", b: "#e11d48", c: "#fb7185" }, // amber to rose
  { a: "#10b981", b: "#0d9488", c: "#34d399" }, // emerald to teal
  { a: "#3b82f6", b: "#7c3aed", c: "#38bdf8" }, // blue to purple
] as const;

export function paletteFor(seed: number) {
  return PALETTES[Math.abs(seed) % PALETTES.length];
}

export function CardCover({
  seed,
  glyph,
  start,
  end,
  className = "h-40",
}: {
  seed: number;
  glyph: React.ReactNode;
  /** Chip shown top left. */
  start?: React.ReactNode;
  /** Chip shown top right. */
  end?: React.ReactNode;
  className?: string;
}) {
  const p = paletteFor(seed);
  const rot = 120 + ((seed * 47) % 90);
  return (
    <div
      aria-hidden={start || end ? undefined : "true"}
      className={`relative isolate overflow-hidden ${className}`}
      style={{
        backgroundImage: [
          `radial-gradient(120% 90% at 85% 0%, ${p.c}99 0%, transparent 55%)`,
          `radial-gradient(90% 90% at 0% 100%, ${p.b}cc 0%, transparent 60%)`,
          `linear-gradient(${rot}deg, ${p.a} 0%, ${p.b} 100%)`,
        ].join(","),
      }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.55) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.55) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          maskImage: "linear-gradient(to bottom, black, transparent 85%)",
          WebkitMaskImage: "linear-gradient(to bottom, black, transparent 85%)",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-6 -right-4 text-white/20 transition-transform duration-500 ease-out group-hover/card:scale-110 motion-reduce:transition-none motion-reduce:group-hover/card:scale-100 [&>svg]:h-32 [&>svg]:w-32 [&>svg]:stroke-[1.25]"
      >
        {glyph}
      </div>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/45 to-transparent" />
      {start || end ? (
        <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-2">
          <div>{start}</div>
          <div>{end}</div>
        </div>
      ) : null}
    </div>
  );
}

/** Frosted chip used over covers. */
export function CoverChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium tracking-wide text-white ring-1 ring-white/20 backdrop-blur-md">
      {children}
    </span>
  );
}
