import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import GlareHover from "@/components/reactbits/GlareHover";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/cv/primitives";
import { InlineMarkdown } from "@/components/cv/InlineMarkdown";

type BadgeTone = React.ComponentProps<typeof Badge>["tone"];

/** Room progress as shown on cards: derived from the 0-100 competency total, nothing is stored. */
export function roomStatus(total: number): { label: string; tone: BadgeTone } {
  if (total >= 100) return { label: "Verified", tone: "success" };
  if (total > 0) return { label: "In progress", tone: "primary" };
  return { label: "Not started", tone: "neutral" };
}

/**
 * One card for every class, training room, quiz and video: a shadcn Card with cover art on top.
 * The title is the only interactive element (a link, or a button when `onClick` is given); a
 * pseudo-element stretches it over the whole card, so there is one tab stop and no nesting.
 */
export function LearningCard({
  eyebrow,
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
  title: string;
  description?: string;
  /** Cover art or thumbnail shown above the text. */
  media: React.ReactNode;
  status?: { label: string; tone: BadgeTone };
  href?: string;
  onClick?: () => void;
  cta: string;
  /** Extra content between the description and the call to action, such as a progress strip. */
  children?: React.ReactNode;
}) {
  const stretch =
    "cv-focus rounded after:absolute after:inset-0 after:z-10 after:rounded-card after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-primary";
  return (
    <GlareHover
      width="100%"
      height="100%"
      background="transparent"
      borderColor="transparent"
      borderRadius="var(--radius-card)"
      glareColor="#ffffff"
      glareOpacity={0.14}
      className="h-full !border-0 transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_18px_40px_-18px_rgba(56,189,248,0.35)] motion-reduce:transform-none motion-reduce:transition-none"
    >
      <Card className="group/card relative h-full w-full gap-0 overflow-hidden rounded-card border border-line bg-surface p-0 ring-0 transition-colors duration-200 hover:border-line-strong">
        {media}
        <div className="flex flex-1 flex-col px-5 pb-5 pt-4">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{eyebrow}</span>
            {status ? (
              <span className="shrink-0 whitespace-nowrap">
                <Badge tone={status.tone}>{status.label}</Badge>
              </span>
            ) : null}
          </div>
          <h3 className="mt-2 line-clamp-2 break-words text-lg font-semibold leading-[1.3] tracking-[-0.01em] text-ink">
            {href ? (
              <Link href={href} className={stretch}>
                {title}
              </Link>
            ) : (
              <button type="button" aria-haspopup="dialog" onClick={onClick} className={`${stretch} cursor-pointer text-left`}>
                {title}
              </button>
            )}
          </h3>
          {description ? (
            <p className="mt-1.5 line-clamp-2 text-sm leading-[1.55] text-ink-2">
              <InlineMarkdown text={description} />
            </p>
          ) : null}
          {children ? <div className="mt-4">{children}</div> : null}
          <span className="mt-auto flex items-center gap-1 pt-5 text-sm font-medium text-primary">
            {cta}
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/card:translate-x-1" aria-hidden="true" />
          </span>
        </div>
      </Card>
    </GlareHover>
  );
}
