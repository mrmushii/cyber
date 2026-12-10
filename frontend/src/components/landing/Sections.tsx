"use client";

import React from "react";
import { motion } from "motion/react";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import { Boxes, ClipboardCheck, Code2, Database, Flag, Lock, Monitor, Play, ShieldCheck, ShoppingBasket, type LucideIcon } from "lucide-react";
import { CardCover, CoverChip } from "@/components/cv/CardCover";
import { Card } from "@/components/ui/card";

/** One of only two scroll reveals on the page (labs and features). Skipped entirely under reduced motion. */
function Reveal({ children }: { children: React.ReactNode }) {
  const reduced = usePrefersReducedMotion();
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

function SectionHead({ id, eyebrow, title, body }: { id: string; eyebrow: string; title: string; body?: string }) {
  return (
    <header className="mb-10 max-w-[60ch]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">{eyebrow}</p>
      <h2 id={id} className="mt-2 text-[2rem] font-semibold leading-[1.15] tracking-[-0.02em]">
        {title}
      </h2>
      {body ? <p className="mt-3 text-[15px] leading-[1.55] text-ink-2">{body}</p> : null}
    </header>
  );
}

const LABS: { title: string; body: string; mode: string; level: string; seed: number; glyph: LucideIcon }[] = [
  { title: "SQL injection on DVWA", body: "Detect the flaw, count columns, run a UNION attack, then patch the query.", mode: "Kali + target", level: "Beginner", seed: 2, glyph: Database },
  { title: "Cross-site scripting", body: "Plant a script through unescaped input, then encode the output.", mode: "Kali + target", level: "Intermediate", seed: 3, glyph: Code2 },
  { title: "OWASP Juice Shop", body: "Solve SQLi and XSS challenges in a deliberately insecure shop.", mode: "Kali + target", level: "Intermediate", seed: 4, glyph: ShoppingBasket },
  { title: "Cryptography workbench", body: "Crack classical ciphers, weak hashes and small RSA keys.", mode: "Runs in browser", level: "Beginner", seed: 1, glyph: Lock },
];

export function LabsRail() {
  return (
    <section id="labs" aria-labelledby="labs-heading" className="border-t border-line py-20">
      <SectionHead id="labs-heading" eyebrow="Labs" title="Hands-on labs on real vulnerable apps" />
      <Reveal>
        <div role="region" aria-label="Lab cards" tabIndex={0} className="cv-focus -mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:overflow-visible lg:px-0">
          <ul role="list" className="flex snap-x gap-5 lg:grid lg:grid-cols-4">
            {LABS.map((lab) => {
              const Glyph = lab.glyph;
              return (
                <li key={lab.title} className="w-[280px] shrink-0 snap-start lg:w-auto">
                  <Card className="h-full gap-0 overflow-hidden rounded-card border border-line bg-surface p-0 ring-0">
                    <CardCover seed={lab.seed} glyph={<Glyph />} className="h-32" start={<CoverChip>{lab.mode}</CoverChip>} end={<CoverChip>{lab.level}</CoverChip>} />
                    <div className="p-5">
                      <h3 className="text-lg font-semibold leading-[1.3] tracking-[-0.01em]">{lab.title}</h3>
                      <p className="mt-1.5 text-sm leading-[1.55] text-ink-2">{lab.body}</p>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        </div>
      </Reveal>
    </section>
  );
}

const FEATURES: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Boxes, title: "Isolated workspace per student", body: "Your own Kali desktop and target app on a private network. Nothing you break touches anyone else." },
  { icon: Flag, title: "Per-student flags", body: "Every student gets a different flag, so the answer can't be passed along." },
  { icon: ShieldCheck, title: "A patch checker, not a guess", body: "Your fix is run against the exploit and against normal behaviour, and both have to pass." },
  { icon: Monitor, title: "Browser crypto lab", body: "Break ciphers, weak hashes and small RSA keys with no machine to start." },
  { icon: ClipboardCheck, title: "Four graded skills", body: "Recognise, Explain, Fix and Verify, up to 25 points each, so you see which skill is missing." },
  { icon: Play, title: "Short explainers", body: "Stuck on ports, DNS or cookies? A few minutes of video, right where you need it." },
];

export function Features() {
  return (
    <section id="features" aria-labelledby="features-heading" className="border-t border-line py-20">
      <SectionHead id="features-heading" eyebrow="Features" title="Built so you can practise, not just watch" />
      <Reveal>
        <ul role="list" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <li key={f.title} className="rounded-card border border-line bg-surface p-6">
              <span className="grid h-10 w-10 place-items-center rounded-lg border border-line-strong bg-raised text-primary">
                <f.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-semibold leading-[1.3] tracking-[-0.01em]">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-[1.55] text-ink-2">{f.body}</p>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

export function Facts() {
  const facts = ["Real vulnerable apps", "4 graded skills", "1 isolated workspace per student", "No install"];
  return (
    <section aria-label="At a glance" className="border-t border-line py-10">
      <ul className="flex flex-wrap justify-between gap-x-8 gap-y-3 font-mono text-sm text-ink-2">
        {facts.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
    </section>
  );
}

export function Instructors({ onStaff }: { onStaff: () => void }) {
  return (
    <section id="instructors" aria-labelledby="instructors-heading" className="border-t border-line py-20">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">For instructors</p>
          <h2 id="instructors-heading" className="mt-2 text-[2rem] font-semibold leading-[1.15] tracking-[-0.02em]">
            Open rooms and quizzes, then see who is stuck where
          </h2>
          <p className="mt-3 max-w-[56ch] text-[15px] leading-[1.55] text-ink-2">
            Upload slides and videos, open practice rooms, release quizzes, and read per-skill scores for the whole class.
          </p>
        </div>
        <div className="lg:justify-self-end">
          <button type="button" onClick={onStaff} className="cv-focus inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-line-strong bg-raised px-4 text-sm font-medium text-ink hover:border-ink-3">
            Instructor or admin sign in
          </button>
        </div>
      </div>
    </section>
  );
}

export function FinalCta({ onStart }: { onStart: () => void }) {
  return (
    <section aria-labelledby="cta-heading" className="border-t border-line py-24 text-center">
      <h2 id="cta-heading" className="mx-auto max-w-[20ch] text-[2.25rem] font-semibold leading-[1.15] tracking-[-0.02em]">
        Start your first lab
      </h2>
      <p className="mx-auto mt-3 max-w-[48ch] text-[15px] leading-[1.55] text-ink-2">Sign in with your IIUC account and open your first lab.</p>
      <button type="button" onClick={onStart} className="cv-focus mt-8 inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-primary px-6 text-sm font-medium text-primary-ink hover:bg-sky-300">
        Sign in
      </button>
    </section>
  );
}
