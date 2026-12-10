"use client";

import React, { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { Logo } from "@/components/cv/Logo";
import { apiFetch } from "@/lib/api";
import type { UserMe } from "@/lib/types";
import { Alert, Button, inputClass } from "@/components/cv/primitives";
import Aurora from "@/components/reactbits/Aurora";
import dynamic from "next/dynamic";
import { HeroGlobe } from "@/components/landing/HeroGlobe";
import { AURORA_STOPS } from "@/components/landing/palette";
import { Facts, Features, FinalCta, Instructors, LabsRail } from "@/components/landing/Sections";

/** Below the fold: GSAP and the story panels load after the hero is interactive. */
const LabStory = dynamic(() => import("@/components/landing/LabStory").then((m) => m.LabStory), {
  ssr: false,
  loading: () => <section id="how-it-works" aria-label="How a lab works" className="min-h-[640px] border-t border-line" />,
});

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
  const focusTimer = useRef<number | undefined>(undefined);
  // Nav: floating pill at the top and when scrolling up; docks into a full-width bar when scrolling down.
  const [docked, setDocked] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      if (y < 24) setDocked(false);
      else if (y > last + 4 && y > 120) setDocked(true);
      else if (y < last - 4) setDocked(false);
      last = y;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => () => window.clearTimeout(focusTimer.current), []);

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

  /** Scrolls to the sign-in panel and moves focus into it. Optionally switches to the staff tab first. */
  const goSignIn = (target?: "student" | "staff") => {
    if (target) {
      setTab(target);
      setError("");
    }
    const panel = document.getElementById("sign-in");
    if (!panel) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    panel.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "center" });
    // Phones: scrolling is enough, focusing would pop the keyboard open.
    if (window.matchMedia("(pointer: coarse)").matches) return;
    window.clearTimeout(focusTimer.current);
    focusTimer.current = window.setTimeout(
      () => document.querySelector<HTMLElement>("#auth-panel input")?.focus({ preventScroll: true }),
      smooth ? 500 : 0,
    );
  };

  const tabClass = (active: boolean) =>
    `cv-focus min-h-9 flex-1 cursor-pointer rounded-md text-sm font-medium transition-colors duration-150 ${
      active ? "bg-raised text-ink" : "text-ink-2 hover:text-ink"
    }`;
  const labelClass = "mb-1.5 block text-[13px] font-medium text-ink";

  return (
    <div className="relative min-h-screen overflow-x-clip bg-canvas text-ink">
      {GOOGLE_CLIENT_ID ? <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" /> : null}

      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[70vh] opacity-60 [mask-image:linear-gradient(to_bottom,black_30%,transparent)]">
        <Aurora colorStops={AURORA_STOPS} amplitude={0.8} speed={0} blend={0.6} />
      </div>

      <header className="fixed inset-x-0 top-0 z-40">
        <div
          data-docked={docked}
          className={`relative mx-auto w-full overflow-hidden backdrop-blur-xl transition-[max-width,margin,border-radius,background-color,border-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] before:pointer-events-none before:absolute before:inset-0 before:bg-gradient-to-b before:from-white/[0.12] before:to-transparent before:transition-opacity before:duration-500 before:content-[''] ${
            docked
              ? "mt-0 max-w-[100vw] rounded-none border-b border-white/10 bg-canvas/80 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.6)] before:opacity-0"
              : "mt-4 max-w-[1100px] rounded-[28px] border border-white/15 bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(255,255,255,0.04),0_10px_40px_-8px_rgba(0,0,0,0.55)] backdrop-saturate-150 before:opacity-100"
          }`}
        >
          <div className="relative mx-auto flex h-14 max-w-[1100px] items-center justify-between pl-5 pr-2">
            <a href="#top" aria-label="CyberVerse Lite, home" className="cv-focus rounded-full">
              <Logo />
            </a>
            <nav aria-label="Sections" className="hidden items-center gap-1 text-[13px] text-ink-2 md:flex">
              {[
                ["#how-it-works", "How it works"],
                ["#labs", "Labs"],
                ["#features", "Features"],
                ["#instructors", "Instructors"],
              ].map(([href, label]) => (
                <a key={href} href={href} className="cv-focus rounded-full px-3.5 py-2 transition-colors duration-150 hover:bg-white/10 hover:text-ink">
                  {label}
                </a>
              ))}
            </nav>
            <button
              type="button"
              onClick={() => goSignIn()}
              className="cv-focus inline-flex min-h-10 cursor-pointer items-center rounded-full bg-white/10 px-5 text-sm font-medium text-ink ring-1 ring-inset ring-white/20 transition-colors duration-150 hover:bg-white/20"
            >
              Sign in
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="relative mx-auto max-w-[1200px] px-4 pt-20 sm:px-6">
        <div className="grid gap-12 pb-16 pt-10 lg:grid-cols-[7fr_5fr] lg:gap-16 lg:pt-20">
          <section aria-labelledby="hero-heading">
            <h1 id="hero-heading" className="max-w-[14ch] text-[2.5rem] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-display">
              Learn it. Break it safely. Fix it. Prove it.
            </h1>
            <p className="mt-6 max-w-[56ch] text-[17px] leading-7 text-ink-2">
              The hands-on lab for CSE-4744. Read the concept, attack a vulnerable app in your own isolated workspace,
              patch the code, then show the patch holds.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button onClick={() => goSignIn("student")}>Start learning</Button>
              <a href="#how-it-works" className="cv-focus inline-flex min-h-10 items-center justify-center rounded-lg border border-line-strong bg-raised px-4 text-sm font-medium text-ink hover:border-ink-3">
                See how it works
              </a>
            </div>

            <div className="mt-6">
              <HeroGlobe />
            </div>
          </section>

          <section id="sign-in" aria-labelledby="signin-heading" className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-panel border border-line bg-surface p-6 shadow-2xl shadow-black/40">
              <h2 id="signin-heading" className="text-lg font-semibold">Sign in</h2>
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

        </div>

        <LabStory />
        <LabsRail />
        <Features />
        <Facts />
        <Instructors onStaff={() => goSignIn("staff")} />
        <FinalCta onStart={() => goSignIn("student")} />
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
