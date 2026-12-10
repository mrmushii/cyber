"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import { Check, X } from "lucide-react";
import { CompetencyStrip, SKILLS } from "@/components/cv/CompetencyStrip";
import DecryptedText from "@/components/reactbits/DecryptedText";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const STEPS = [
  { name: "Recognise", text: "Spot the flaw in a live, isolated app. Here: probe the DVWA user lookup until it leaks its columns." },
  { name: "Explain", text: "Say why it works. Pick the true root cause from the options." },
  { name: "Fix", text: "Patch the vulnerable code yourself, in the browser." },
  { name: "Verify", text: "The checker replays the attack against your patch, and the normal app behaviour too." },
];

/** The pinned layout needs ~760px of height; shorter windows get the stacked list instead of a clipped panel. */
const TALL_AND_WIDE = "(min-width: 1024px) and (min-height: 760px)";

const URL = "http://MACHINE_IP/vulnerabilities/sqli/?id=";
const TERMINAL: { cmd: string; out: string }[] = [
  { cmd: `curl "${URL}1'"`, out: "You have an error in your SQL syntax" },
  { cmd: `curl "${URL}1' ORDER BY 3-- -"`, out: "Unknown column '3' in 'order clause'" },
  { cmd: `curl "${URL}1' UNION SELECT NULL,flag FROM cv.secrets-- -"`, out: "Surname:" },
];

function Panel({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-card border border-line-strong bg-surface">
      <div className="border-b border-line px-5 py-3 font-mono text-xs text-ink-3">{label}</div>
      <div className="min-h-[300px] p-5">{children}</div>
    </div>
  );
}

function Terminal({ animate }: { animate: boolean }) {
  return (
    <Panel label="Kali workspace · example session">
      <div className="space-y-3 font-mono text-[13px] leading-6">
        {TERMINAL.map((l, i) => (
          <div
            key={l.cmd}
            className={animate ? "animate-in fade-in slide-in-from-bottom-1 fill-mode-both duration-500" : ""}
            style={animate ? { animationDelay: `${i * 700}ms` } : undefined}
          >
            <p className="break-all text-ink">
              <span className="text-primary">$ </span>
              {l.cmd}
            </p>
            <p className="text-ink-2">
              {l.out}{" "}
              {i === 2 ? (
                animate ? (
                  <DecryptedText text="CYBERVERSE{example_flag}" animateOn="view" speed={60} className="text-success" encryptedClassName="text-ink-3" />
                ) : (
                  <span className="text-success">CYBERVERSE{"{example_flag}"}</span>
                )
              ) : null}
            </p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

const OPTIONS = [
  "NULL converts to every common data type, so the data types always match",
  "NULL makes the database ignore the original query",
  "NULL bypasses the password check",
  "NULL is the only value UNION accepts",
];

function Mcq() {
  return (
    <Panel label="Question · Explain">
      <p className="text-[15px] font-medium text-ink">Why do we inject NULL values instead of strings or numbers when counting columns?</p>
      <ul className="mt-4 space-y-2">
        {OPTIONS.map((o, i) => (
          <li
            key={o}
            className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
              i === 0 ? "border-success/50 bg-success/10 text-ink" : "border-line text-ink-2"
            }`}
          >
            {i === 0 ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" /> : <span className="w-4 shrink-0" />}
            {o}
            {i === 0 ? <span className="sr-only"> (correct answer)</span> : null}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Diff() {
  const rows: [string, string][] = [
    ["-", `query = f"SELECT ... WHERE username = '{username}'"`],
    ["-", "cursor.execute(query)"],
    ["+", `query = "SELECT ... WHERE username = ? AND password = ?"`],
    ["+", "cursor.execute(query, (username, password))"],
  ];
  return (
    <Panel label="login_user.py · Fix">
      <pre className="overflow-x-auto font-mono text-[13px] leading-7">
        {rows.map(([sign, code]) => (
          <div key={code} className={`-mx-5 px-5 ${sign === "-" ? "bg-danger/10 text-danger" : "bg-success/10 text-success"}`}>
            <span aria-label={sign === "-" ? "removed" : "added"} className="mr-3 select-none">
              {sign}
            </span>
            {code}
          </div>
        ))}
      </pre>
    </Panel>
  );
}

function Verify() {
  return (
    <Panel label="Patch checker · Verify">
      <ul className="space-y-3 text-sm">
        <li className="flex items-center gap-3 text-ink">
          <Check className="h-4 w-4 text-success" aria-hidden="true" />
          Exploit suite: the injection no longer works
        </li>
        <li className="flex items-center gap-3 text-ink">
          <Check className="h-4 w-4 text-success" aria-hidden="true" />
          Functionality suite: valid logins still work
        </li>
      </ul>
      <div className="mt-8">
        <CompetencyStrip scores={{ recognition: 25, explanation: 25, remediation: 25, verification: 25 }} />
        <p className="mt-2 text-xs text-ink-3">Illustrative checker output and an example score.</p>
      </div>
    </Panel>
  );
}

function StepPanel({ index, animate }: { index: number; animate: boolean }) {
  return [<Terminal key="t" animate={animate} />, <Mcq key="m" />, <Diff key="d" />, <Verify key="v" />][index];
}

/** Pinned scroll story on wide screens with motion allowed; otherwise a plain stacked list with the same content. */
export function LabStory() {
  const reduced = usePrefersReducedMotion();
  const section = useRef<HTMLElement>(null);
  // Lazy init is safe: this component only renders on the client (ssr:false), so there is no first-paint swap.
  const [wide, setWide] = useState(() => window.matchMedia(TALL_AND_WIDE).matches);
  const [step, setStep] = useState(0);
  const pinned = wide && !reduced;

  useEffect(() => {
    const mq = window.matchMedia(TALL_AND_WIDE);
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useGSAP(
    () => {
      if (!pinned) {
        setStep(0);
        return;
      }
      const st = ScrollTrigger.create({
        trigger: section.current,
        start: "top top+=88",
        end: "+=240%",
        pin: true,
        onUpdate: (self) => setStep(Math.min(STEPS.length - 1, Math.floor(self.progress * STEPS.length))),
      });
      return () => st.kill();
    },
    { dependencies: [pinned], scope: section, revertOnUpdate: true },
  );

  const heading = (
    <header className="mb-10 max-w-[60ch]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">How a lab works</p>
      <h2 id="how-heading" className="mt-2 text-[2rem] font-semibold leading-[1.15] tracking-[-0.02em]">
        Every lab goes through the same four steps
      </h2>
      <p className="mt-3 text-[15px] leading-[1.55] text-ink-2">
        Shown on the SQL injection room. Other labs use some of these steps. Each skill is worth up to 25 points.
      </p>
    </header>
  );

  if (!pinned) {
    return (
      <section id="how-it-works" aria-labelledby="how-heading" ref={section} className="border-t border-line py-20">
        {heading}
        <ol className="space-y-12">
          {STEPS.map((s, i) => (
            <li key={s.name} className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
              <div>
                <span className={`font-mono text-sm font-semibold ${SKILLS[i].text}`}>{i + 1}</span>
                <h3 className="mt-1 text-xl font-semibold">{s.name}</h3>
                <p className="mt-2 text-[15px] leading-[1.55] text-ink-2">{s.text}</p>
              </div>
              <StepPanel index={i} animate={false} />
            </li>
          ))}
        </ol>
      </section>
    );
  }

  return (
    <section id="how-it-works" aria-labelledby="how-heading" ref={section} className="flex min-h-[calc(100vh-5.5rem)] flex-col justify-center border-t border-line bg-canvas py-12">
      {heading}
      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-12">
        <ol className="space-y-6">
          {STEPS.map((s, i) => (
            <li key={s.name} aria-current={i === step ? "step" : undefined} className={`transition-opacity duration-300 ${i === step ? "opacity-100" : "opacity-65"}`}>
              <span className={`font-mono text-sm font-semibold ${SKILLS[i].text}`}>{i + 1}</span>
              <h3 className="mt-0.5 text-lg font-semibold">{s.name}</h3>
              <p className="mt-1 text-sm leading-[1.55] text-ink-2">{s.text}</p>
            </li>
          ))}
        </ol>
        <div key={step} className="animate-in fade-in duration-300">
          <StepPanel index={step} animate />
        </div>
      </div>
    </section>
  );
}
