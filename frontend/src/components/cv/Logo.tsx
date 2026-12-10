import React, { useId } from "react";

/**
 * CyberVerse mark: an orbit ring with an open gap, a node sitting in the gap, and a terminal prompt inside.
 * The ring is the "verse" (the same globe as the landing hero), the prompt is the hands-on lab.
 */
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-g`} x1="4" y1="28" x2="28" y2="4" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38bdf8" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <circle
        cx="16"
        cy="16"
        r="12"
        stroke={`url(#${id}-g)`}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="62 13.4"
        transform="rotate(-60 16 16)"
      />
      <circle cx="16" cy="4" r="2.4" fill="#8b5cf6" />
      <path d="M12 12.5 17.5 16 12 19.5" stroke="#e8eef8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.5 20.5H23" stroke="#e8eef8" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ sub }: { sub?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-[-0.01em] text-ink">
          CyberVerse<span className="ml-1 font-mono text-[11px] font-normal text-ink-3">lite</span>
        </span>
        {sub ? <span className="block text-xs text-ink-3">{sub}</span> : null}
      </span>
    </span>
  );
}
