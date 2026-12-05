"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";

export const SKILLS = [
  { key: "recognition", label: "Recognition", short: "Recognise", fill: "bg-skill-recognize", text: "text-skill-recognize" },
  { key: "explanation", label: "Explanation", short: "Explain", fill: "bg-skill-explain", text: "text-skill-explain" },
  { key: "remediation", label: "Remediation", short: "Fix", fill: "bg-skill-remediate", text: "text-skill-remediate" },
  { key: "verification", label: "Verification", short: "Verify", fill: "bg-skill-verify", text: "text-skill-verify" },
] as const;

export type SkillScores = Record<(typeof SKILLS)[number]["key"], number>;

const SIZES = {
  sm: "h-1.5 gap-0.5",
  md: "h-2.5 gap-1",
  lg: "h-4 gap-1.5",
} as const;

/**
 * The product signature: four cells, one per graded skill, each filled to its score out of 25.
 * Always the same order and hues. Values are exposed as text for assistive tech.
 */
export function CompetencyStrip({
  scores,
  size = "md",
  legend = false,
  showTotal = true,
  delta,
  className = "",
}: {
  scores: SkillScores;
  size?: keyof typeof SIZES;
  legend?: boolean;
  showTotal?: boolean;
  /** Short text such as "+5 Remediation", shown after a score change. */
  delta?: string;
  className?: string;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const total = SKILLS.reduce((sum, s) => sum + scores[s.key], 0);
  const label = `Skill scores: ${SKILLS.map((s) => `${s.label} ${scores[s.key]} of 25`).join(", ")}. Total ${total} of 100.`;

  return (
    <div className={className}>
      <div className="flex items-center gap-3">
      <div role="img" aria-label={label} className={`grid flex-1 grid-cols-4 ${SIZES[size]}`}>
        {SKILLS.map((s) => {
          const pct = Math.max(0, Math.min(100, (scores[s.key] / 25) * 100));
          return (
            <div key={s.key} className="overflow-hidden rounded-[3px] bg-line">
              <div
                className={`h-full ${s.fill} transition-[width] duration-[600ms] ease-out`}
                style={{ width: shown ? `${pct}%` : "0%" }}
              />
            </div>
          );
        })}
      </div>
      {showTotal ? (
        <span className="flex shrink-0 items-center gap-1.5 font-mono text-[13px] text-ink-2">
          {total} / 100
          {total >= 100 ? (
            <span className="flex items-center gap-1 font-sans text-xs font-medium text-success">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Verified
            </span>
          ) : null}
        </span>
      ) : null}
      </div>
      <span aria-live="polite" className="text-xs font-medium text-ink">
        {delta ? <span className="mt-1 inline-block">{delta}</span> : null}
      </span>
      {legend ? (
        <dl className="mt-2.5 grid grid-cols-4 gap-1.5 text-xs">
          {SKILLS.map((s) => (
            <div key={s.key}>
              <dt className={`font-medium ${s.text}`}>{s.label}</dt>
              <dd className="mt-0.5 font-mono text-ink-2">{scores[s.key]} / 25</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
