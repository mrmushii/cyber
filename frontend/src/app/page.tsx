"use client";

import React, { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { UserMe } from "@/lib/types";
import { Alert, Button, inputClass } from "@/components/cv/primitives";
import { CompetencyStrip, SKILLS } from "@/components/cv/CompetencyStrip";
import Aurora from "@/components/reactbits/Aurora";
import SpotlightCard from "@/components/reactbits/SpotlightCard";

const LABS = [
  {
    title: "SQL injection",
    body: "Find the injectable query in a real web app, explain why it breaks, then rewrite it with parameters.",
    mode: "Kali workspace and target app",
  },
  {
    title: "Cross-site scripting",
    body: "Plant a script through unescaped input, trace how it reaches the page, then encode the output.",
    mode: "Kali workspace and target app",
  },
  {
    title: "Cryptography",
    body: "Hash, encrypt and exchange keys step by step, and see exactly where weak choices fail.",
    mode: "Runs in your browser",
  },
];

const STEP_TEXT = [
  "Spot the flaw in a live, isolated app.",
  "Say why it works, in your own words.",
  "Patch the vulnerable code.",
  "Run the attack again and show it fails.",
];

const STEP_NAME = ["Recognise", "Explain", "Fix", "Verify"];

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

export default function HomePage() {
  const [tab, setTab] = useState<"student" | "staff">("student");
  const [devEmail, setDevEmail] = useState("c233125@iiuc.ac.bd");
  const [staffMode, setStaffMode] = useState<"login" | "signup" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const gsiRef = useRef<HTMLDivElement | null>(null);

  const routeAfterLogin = (user: UserMe) => {
    if (user.status === "pending") {
      window.location.href = "/pending";
      return;
    }
    if (user.roles.includes("superadmin")) {
      window.location.href = "/admin";
      return;
    }
    if (user.roles.includes("instructor")) {
      window.location.href = "/instructor";
      return;
    }
    if (user.student_profile && !user.student_profile.completed) {
      window.location.href = "/onboarding";
      return;
    }
    window.location.href = "/dashboard";
  };

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !gsiRef.current) return;
    const w = window as unknown as {
      google?: {
        accounts: {
          id: {
            initialize: (cfg: Record<string, unknown>) => void;
            renderButton: (el: HTMLElement, cfg: Record<string, unknown>) => void;
          };
        };
      };
    };
    if (!w.google?.accounts?.id) return;
    w.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: async (resp: { credential: string }) => {
        try {
          const endpoint = tab === "student" ? "/api/auth/student/google" : "/api/auth/instructor/google";
          const user = await apiFetch<UserMe>(endpoint, {
            method: "POST",
            body: JSON.stringify({ id_token: resp.credential }),
          });
          routeAfterLogin(user);
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : "Google Sign-In failed");
        }
      },
    });
    w.google.accounts.id.renderButton(gsiRef.current, { theme: "outline", size: "large", width: 320 });
  }, [tab]);

  const handleStudentGoogleDev = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await apiFetch<UserMe>("/api/auth/student/google", {
        method: "POST",
        body: JSON.stringify({
          id_token: "dev",
          dev_email: devEmail,
          dev_hd: "iiuc.ac.bd",
          dev_name: devEmail.split("@")[0].toUpperCase(),
        }),
      });
      routeAfterLogin(user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      if (staffMode === "signup") {
        await apiFetch("/api/auth/instructor/signup", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        setInfo("Instructor account created. You can sign in now; a superadmin must approve your account.");
        setStaffMode("login");
      } else if (staffMode === "reset") {
        if (!resetToken) {
          const res = await apiFetch<{ ok: boolean; dev_reset_token?: string | null }>(
            "/api/auth/instructor/password-reset-request",
            { method: "POST", body: JSON.stringify({ email }) }
          );
          if (res.dev_reset_token) setResetToken(res.dev_reset_token);
          setInfo("If that instructor account exists, a reset token has been generated.");
        } else {
          await apiFetch("/api/auth/instructor/password-reset-confirm", {
            method: "POST",
            body: JSON.stringify({ token: resetToken, new_password: password }),
          });
          setInfo("Password updated. You can now sign in.");
          setResetToken("");
          setStaffMode("login");
        }
      } else {
        const user = await apiFetch<UserMe>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        routeAfterLogin(user);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const tabClass = (active: boolean) =>
    `cv-focus min-h-9 flex-1 cursor-pointer rounded-md text-sm font-medium transition-colors duration-150 ${
      active ? "bg-raised text-ink" : "text-ink-2 hover:text-ink"
    }`;
  const labelClass = "mb-1.5 block text-[13px] font-medium text-ink";

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-canvas text-ink">
      {GOOGLE_CLIENT_ID ? <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" /> : null}

      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[70vh] opacity-60 [mask-image:linear-gradient(to_bottom,black_30%,transparent)]">
        <Aurora colorStops={["#38BDF8", "#8B5CF6", "#080D19"]} amplitude={0.8} speed={0.4} blend={0.6} />
      </div>

      <header className="relative mx-auto flex max-w-[1200px] items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-line-strong bg-surface">
            <ShieldCheck className="h-4.5 w-4.5 text-primary" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold">CyberVerse Lite</span>
        </div>
        <span className="text-[13px] text-ink-2">CSE-4744 Computer Security, IIUC</span>
      </header>

      <main className="relative mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="grid gap-12 pb-16 pt-10 lg:grid-cols-[7fr_5fr] lg:gap-16 lg:pt-20">
          <section aria-labelledby="hero-heading">
            <h1 id="hero-heading" className="max-w-[14ch] text-[2.5rem] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-display">
              Learn it. Break it safely. Fix it. Prove it.
            </h1>
            <p className="mt-6 max-w-[56ch] text-[17px] leading-7 text-ink-2">
              The hands-on lab for CSE-4744. Read the concept, attack a vulnerable app in your own isolated workspace,
              patch the code, then show the patch holds.
            </p>

            <div className="mt-12 hidden lg:block">
              <GradingSteps />
            </div>
          </section>

          <section aria-label="Sign in" className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-panel border border-line bg-surface p-6 shadow-2xl shadow-black/40">
              <h2 className="text-lg font-semibold">Sign in</h2>
              <div role="tablist" aria-label="Account type" className="mt-4 flex gap-1 rounded-lg border border-line p-1">
                {(["student", "staff"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    id={`tab-${t}`}
                    aria-selected={tab === t}
                    aria-controls="auth-panel"
                    tabIndex={tab === t ? 0 : -1}
                    onClick={() => { setTab(t); setError(""); }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                        const next = t === "student" ? "staff" : "student";
                        setTab(next);
                        setError("");
                        document.getElementById(`tab-${next}`)?.focus();
                      }
                    }}
                    className={tabClass(tab === t)}
                  >
                    {t === "student" ? "IIUC student" : "Instructor or admin"}
                  </button>
                ))}
              </div>

              <div id="auth-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-5 space-y-4">
                {error ? <Alert tone="danger">{error}</Alert> : null}
                {info ? <Alert tone="success">{info}</Alert> : null}

                {tab === "student" ? (
                  <form onSubmit={handleStudentGoogleDev} className="space-y-4">
                    <p className="text-[13px] leading-5 text-ink-2">
                      Use your IIUC Google Workspace account (<span className="font-mono text-ink">@iiuc.ac.bd</span>). We
                      don&apos;t store a password.
                    </p>
                    <div>
                      <label htmlFor="student-email" className={labelClass}>
                        Student email
                      </label>
                      <input
                        id="student-email"
                        type="email"
                        required
                        value={devEmail}
                        onChange={(e) => setDevEmail(e.target.value)}
                        placeholder="c233125@iiuc.ac.bd"
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <Button type="submit" disabled={loading} className="w-full">
                      {loading ? "Signing in…" : "Sign in with IIUC Google"}
                    </Button>
                    {GOOGLE_CLIENT_ID ? <div ref={gsiRef} className="flex justify-center pt-1" /> : null}
                  </form>
                ) : (
                  <form onSubmit={handleStaffSubmit} className="space-y-4">
                    <p className="text-[13px] text-ink-2">
                      {staffMode === "login"
                        ? "Sign in with your staff email and password."
                        : staffMode === "signup"
                        ? "Request an instructor account. A superadmin approves it before you can teach."
                        : "Reset your password. Leave the token empty to request one."}
                    </p>
                    <div>
                      <label htmlFor="staff-email" className={labelClass}>
                        Email
                      </label>
                      <input id="staff-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
                    </div>
                    {staffMode === "reset" ? (
                      <div>
                        <label htmlFor="reset-tok" className={labelClass}>
                          Reset token
                        </label>
                        <input id="reset-tok" value={resetToken} onChange={(e) => setResetToken(e.target.value)} className={`${inputClass} font-mono text-xs`} />
                      </div>
                    ) : null}
                    {staffMode !== "reset" || resetToken ? (
                      <div>
                        <label htmlFor="staff-pw" className={labelClass}>
                          {staffMode === "reset" ? "New password" : "Password"}
                        </label>
                        <input id="staff-pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
                      </div>
                    ) : null}
                    <Button type="submit" disabled={loading} className="w-full">
                      {loading
                        ? "Please wait…"
                        : staffMode === "login"
                        ? "Sign in"
                        : staffMode === "signup"
                        ? "Request account"
                        : resetToken
                        ? "Set new password"
                        : "Request reset token"}
                    </Button>
                    <div className="flex flex-wrap justify-between gap-2 text-[13px]">
                      <button
                        type="button"
                        onClick={() => setStaffMode(staffMode === "reset" ? "login" : "reset")}
                        className="cv-focus cursor-pointer rounded text-ink-2 hover:text-ink"
                      >
                        {staffMode === "reset" ? "Back to sign in" : "Forgot password?"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setStaffMode(staffMode === "login" ? "signup" : "login")}
                        className="cv-focus cursor-pointer rounded text-primary hover:underline"
                      >
                        {staffMode === "login" ? "Request an instructor account" : "Back to sign in"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </section>

          <div className="lg:hidden">
            <GradingSteps />
          </div>
        </div>

        <section aria-labelledby="labs-heading" className="border-t border-line py-16">
          <h2 id="labs-heading" className="text-xl font-semibold">
            Three labs, each on a real vulnerable app
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {LABS.map((lab) => (
              <SpotlightCard
                key={lab.title}
                className="rounded-card p-6"
                spotlightColor="#38BDF8"
                intensity={0.12}
                style={{ "--spotlight-card-surface": "var(--color-surface)", "--spotlight-card-border": "var(--color-line)", "--spotlight-card-shadow": "none" } as React.CSSProperties}
              >
                <h3 className="text-base font-semibold text-ink">{lab.title}</h3>
                <p className="mt-2 text-[13px] leading-5 text-ink-2">{lab.body}</p>
                <p className="mt-5 text-xs text-ink-3">{lab.mode}</p>
              </SpotlightCard>
            ))}
          </div>
        </section>
      </main>

      <footer className="relative border-t border-line">
        <div className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-2 px-4 py-6 text-[13px] text-ink-3 sm:px-6">
          <span>CyberVerse Lite, CSE-4744 Computer Security Lab, IIUC</span>
          <span>Runs locally. Every student gets an isolated workspace.</span>
        </div>
      </footer>
    </div>
  );
}

function GradingSteps() {
  return (
    <div>
      <h2 className="text-[15px] font-semibold text-ink">How every lab is graded</h2>
      <ol className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {SKILLS.map((skill, i) => (
          <li key={skill.key} className="flex gap-3">
            <span className={`font-mono text-sm font-semibold ${skill.text}`}>{i + 1}</span>
            <span>
              <span className="block text-sm font-medium text-ink">
                {STEP_NAME[i]} <span className="font-normal text-ink-3">({skill.label}, 25 points)</span>
              </span>
              <span className="mt-0.5 block text-[13px] text-ink-2">{STEP_TEXT[i]}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-6 max-w-md">
        <CompetencyStrip scores={{ recognition: 25, explanation: 18, remediation: 12, verification: 6 }} />
        <p className="mt-2 text-xs text-ink-3">Example score, read left to right in the same order.</p>
      </div>
    </div>
  );
}
