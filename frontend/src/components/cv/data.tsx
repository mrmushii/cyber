"use client";

import React from "react";
import { Search } from "lucide-react";
import { inputClass } from "./primitives";
import { parseServerTime } from "@/lib/time";

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  idBase,
}: {
  tabs: { id: T; label: string; badge?: number }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  idBase: string;
}) {
  const base = idBase;
  const goTo = (index: number) => {
    const next = tabs[(index + tabs.length) % tabs.length].id;
    onChange(next);
    document.getElementById(`${base}-${next}`)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="mb-6 flex gap-1 border-b border-line">
      {tabs.map((t, i) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            id={`${base}-${t.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${base}-panel`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") goTo(i + 1);
              if (e.key === "ArrowLeft") goTo(i - 1);
              if (e.key === "Home") goTo(0);
              if (e.key === "End") goTo(tabs.length - 1);
            }}
            className={`cv-focus relative -mb-px flex min-h-11 cursor-pointer items-center gap-2 border-b-2 px-4 text-sm font-medium transition-colors duration-150 ${
              active ? "border-primary text-ink" : "border-transparent text-ink-2 hover:text-ink"
            }`}
          >
            {t.label}
            {t.badge ? (
              <span className="rounded-md bg-warning/15 px-1.5 font-mono text-xs text-warning">
                {t.badge}
                <span className="sr-only"> need attention</span>
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ idBase, active, children }: { idBase: string; active: string; children: React.ReactNode }) {
  return (
    <div role="tabpanel" id={`${idBase}-panel`} aria-labelledby={`${idBase}-${active}`} tabIndex={0} className="outline-none">
      {children}
    </div>
  );
}

export function Table({ children, caption }: { children: React.ReactNode; caption: string }) {
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-surface">
      <table className="w-full min-w-max text-left">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export function Th({ children, sticky = false }: { children?: React.ReactNode; sticky?: boolean }) {
  return (
    <th
      scope="col"
      className={`border-b border-line px-4 py-2.5 text-xs font-medium text-ink-2 ${sticky ? "sticky left-0 bg-surface" : ""}`}
    >
      {children}
    </th>
  );
}

export function Td({ children, sticky = false, mono = false }: { children?: React.ReactNode; sticky?: boolean; mono?: boolean }) {
  return (
    <td className={`px-4 py-3 text-[13px] text-ink ${mono ? "font-mono text-xs" : ""} ${sticky ? "sticky left-0 bg-surface" : ""}`}>
      {children}
    </td>
  );
}

export const rowClass = "border-b border-line last:border-0 hover:bg-raised/50";

export function SearchInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="relative w-full max-w-xs">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} pl-9`}
      />
    </div>
  );
}

export function Field({ label, children, htmlFor }: { label: string; children: React.ReactNode; htmlFor: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-ink">
        {label}
      </label>
      {children}
    </div>
  );
}

export function localTime(iso: string) {
  return parseServerTime(iso).toLocaleString();
}
