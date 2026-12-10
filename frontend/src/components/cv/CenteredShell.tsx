import React from "react";
import { Logo } from "@/components/cv/Logo";

/** Shell for single-purpose screens before the app proper: sign-in follow-ups such as onboarding and approval. */
export function CenteredShell({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-4 py-10 text-ink">
      <div className="w-full max-w-[480px]">
        <div className="mb-8">
          <Logo />
        </div>
        <div className="rounded-panel border border-line bg-surface p-6 sm:p-8">
          <h1 className="text-title font-semibold">{title}</h1>
          {description ? <p className="mt-2 max-w-[52ch] text-[14px] leading-6 text-ink-2">{description}</p> : null}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
  );
}
