"use client";

import React, { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { Shield, Terminal, Lock, CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { UserMe } from "@/lib/types";
import { AlertBanner, PrimaryButton } from "@/components/ui";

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

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      {GOOGLE_CLIENT_ID ? <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" /> : null}
      <div className="mx-auto w-full max-w-4xl grid gap-8 lg:grid-cols-2 items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-medium text-teal-800">
            <Shield className="h-3.5 w-3.5" />
            CSE-4744 Computer Security Lab · IIUC
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            CyberVerse Lite
          </h1>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Learn a security concept, practise it in an isolated browser-based Kali AttackBox against real vulnerable targets, and prove you can patch it.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-slate-700">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0" />
              <span>Calm reading materials & embedded concept explainers</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Terminal className="h-4 w-4 text-teal-700 shrink-0" />
              <span>Isolated per-student AttackBox + OWASP Juice Shop, SQLi & XSS targets</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Lock className="h-4 w-4 text-teal-700 shrink-0" />
              <span>Four-part assessment: Recognise, Explain, Fix, Verify</span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm font-medium">
            <button
              type="button"
              onClick={() => { setTab("student"); setError(""); }}
              className={`cursor-pointer rounded-md py-2 transition-colors ${
                tab === "student" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              IIUC Student
            </button>
            <button
              type="button"
              onClick={() => { setTab("staff"); setError(""); }}
              className={`cursor-pointer rounded-md py-2 transition-colors ${
                tab === "staff" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              Instructor / Admin
            </button>
          </div>

          {error ? <div className="mb-4"><AlertBanner tone="danger" message={error} /></div> : null}
          {info ? <div className="mb-4"><AlertBanner tone="success" message={info} /></div> : null}

          {tab === "student" ? (
            <form onSubmit={handleStudentGoogleDev} className="space-y-4">
              <p className="text-sm text-slate-600">
                Sign in with your IIUC Google Workspace account (<code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">@iiuc.ac.bd</code>). No password is stored.
              </p>
              <div>
                <label htmlFor="student-email" className="block text-xs font-medium text-slate-700 mb-1">
                  IIUC Student Email (Dev / Google Workspace)
                </label>
                <input
                  id="student-email"
                  type="email"
                  required
                  value={devEmail}
                  onChange={(e) => setDevEmail(e.target.value)}
                  placeholder="c233125@iiuc.ac.bd"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
              <PrimaryButton type="submit" disabled={loading} className="w-full">
                {loading ? "Signing in..." : "Sign in with IIUC Google"}
              </PrimaryButton>
              {GOOGLE_CLIENT_ID ? <div ref={gsiRef} className="pt-2 flex justify-center" /> : null}
            </form>
          ) : (
            <form onSubmit={handleStaffSubmit} className="space-y-4">
              <div className="flex justify-between items-center text-xs text-slate-600">
                <span>
                  {staffMode === "login" ? "Staff sign in" : staffMode === "signup" ? "Request instructor account" : "Reset password"}
                </span>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setStaffMode(staffMode === "reset" ? "login" : "reset")}
                    className="cursor-pointer font-medium text-slate-600 hover:underline"
                  >
                    {staffMode === "reset" ? "Back to sign in" : "Forgot password?"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStaffMode(staffMode === "login" ? "signup" : "login")}
                    className="cursor-pointer font-medium text-teal-700 hover:underline"
                  >
                    {staffMode === "login" ? "Need an instructor account?" : "Back to sign in"}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="staff-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Email
                </label>
                <input
                  id="staff-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
              {staffMode === "reset" ? (
                <div>
                  <label htmlFor="reset-tok" className="block text-xs font-medium text-slate-700 mb-1">
                    Reset Token (leave blank first to request)
                  </label>
                  <input
                    id="reset-tok"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                  />
                </div>
              ) : null}
              {staffMode !== "reset" || resetToken ? (
                <div>
                  <label htmlFor="staff-pw" className="block text-xs font-medium text-slate-700 mb-1">
                    {staffMode === "reset" ? "New Password" : "Password"}
                  </label>
                  <input
                    id="staff-pw"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
              ) : null}
              <PrimaryButton type="submit" disabled={loading} className="w-full">
                {loading
                  ? "Please wait..."
                  : staffMode === "login"
                  ? "Sign in"
                  : staffMode === "signup"
                  ? "Create pending instructor"
                  : resetToken
                  ? "Confirm New Password"
                  : "Request Reset Token"}
              </PrimaryButton>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

