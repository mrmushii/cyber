import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/cv/primitives";

type BadgeTone = React.ComponentProps<typeof Badge>["tone"];

/** Room progress as shown on cards: derived from the 0-100 competency total, nothing is stored. */
export function roomStatus(total: number): { label: string; tone: BadgeTone } {
  if (total >= 100) return { label: "Verified", tone: "success" };
  if (total > 0) return { label: "In progress", tone: "primary" };
  return { label: "Not started", tone: "neutral" };
}

/**
 * One card for every class, training room, quiz and video. The title is the single interactive
 * element (a link, or a button when `onClick` is given); a pseudo-element stretches it over the
 * whole card so there is one tab stop and no nested interactive content.
 */
export function LearningCard({
  eyebrow,
  icon,
  title,
  description,
  media,
  status,
  href,
  onClick,
  cta,
  children,
}: {
  eyebrow: string;
  icon: React.ReactNode;
  title: string;
  description?: string;
  /** Optional thumbnail shown above the text (video cards). */
  media?: React.ReactNode;
  status?: { label: string; tone: BadgeTone };
  href?: string;
  onClick?: () => void;
  /** Call to action text shown at the bottom right, such as "Start room". */
  cta: string;
  /** Extra content between the description and the footer, such as a competency strip. */
  children?: React.ReactNode;
}) {
  const stretch =
    "cv-focus rounded after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-primary";
  const heading = (
    <h3 className="text-[15px] font-semibold leading-snug text-ink">
      {href ? (
        <Link href={href} className={stretch}>
          {title}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={`${stretch} cursor-pointer text-left`}>
          {title}
        </button>
      )}
    </h3>
  );

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface transition duration-150 hover:-translate-y-0.5 hover:border-line-strong hover:bg-raised motion-reduce:transform-none motion-reduce:transition-none">
      {media}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-2">
            <span className="text-ink-3 group-hover:text-primary" aria-hidden="true">
              {icon}
            </span>
            {eyebrow}
          </span>
          {status ? <Badge tone={status.tone}>{status.label}</Badge> : null}
        </div>
        <div className="mt-3">{heading}</div>
        {description ? <p className="mt-1.5 line-clamp-2 text-[13px] leading-5 text-ink-2">{description}</p> : null}
        {children ? <div className="mt-4">{children}</div> : null}
        <span className="mt-auto flex items-center justify-end gap-1 pt-5 text-[13px] font-medium text-primary">
          {cta}
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </article>
  );
}
