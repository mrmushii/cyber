"use client";

import React, { useState } from "react";
import { KeyRound, Hash, Lock } from "lucide-react";

export function CryptoWorkbench() {
  const [caesarInput, setCaesarInput] = useState("FBEHUYHUVH{FDHVDU_VKLIW}");
  const [caesarShift, setCaesarShift] = useState(3);

  const [shaInput, setShaInput] = useState("password");
  const [shaDigest, setShaDigest] = useState("");

  const [rsaP, setRsaP] = useState(61);
  const [rsaQ, setRsaQ] = useState(53);

  const decodeCaesar = (text: string, shift: number) => {
    return text.replace(/[A-Za-z]/g, (ch) => {
      const base = ch <= "Z" ? 65 : 97;
      return String.fromCharCode(((((ch.charCodeAt(0) - base - shift) % 26) + 26) % 26) + base);
    });
  };

  const computeSha256 = async () => {
    if (!window.crypto?.subtle) {
      setShaDigest("Hashing needs a secure page (https or localhost).");
      return;
    }
    const enc = new TextEncoder().encode(shaInput);
    const buf = await window.crypto.subtle.digest("SHA-256", enc);
    const hex = Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    setShaDigest(hex);
  };

  return (
    <div className="space-y-5 text-ink">
      <div className="rounded-card border border-line bg-surface p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
          <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Shift cipher decoder</span>
        </div>
        <label htmlFor="caesar-in" className="mb-1 block text-[13px] text-ink-2">Ciphertext</label>
        <input
          id="caesar-in"
          value={caesarInput}
          onChange={(e) => setCaesarInput(e.target.value)}
          className="w-full rounded-lg cv-focus cv-focus border border-line-strong bg-raised px-3 py-2 font-mono text-xs text-ink"
        />
        <div className="mt-3 flex items-center gap-3">
          <label className="text-[13px] text-ink-2">Shift:</label>
          <input
            id="caesar-shift"
            type="number"
            min={0}
            max={25}
            value={caesarShift}
            onChange={(e) => setCaesarShift(Math.max(0, Math.min(25, Math.trunc(Number(e.target.value)) || 0)))}
            className="w-20 rounded cv-focus cv-focus border border-line-strong bg-raised px-2 py-1 font-mono text-xs"
          />
        </div>
        <div className="mt-3 rounded-lg bg-canvas p-2.5 font-mono text-xs text-ink">
          Decoded: {decodeCaesar(caesarInput, caesarShift)}
        </div>
      </div>

      <div className="rounded-card border border-line bg-surface p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
          <Hash className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>SHA-256 hash</span>
        </div>
        <div className="flex gap-2">
          <input
            value={shaInput}
            onChange={(e) => setShaInput(e.target.value)}
            className="flex-1 rounded-lg cv-focus cv-focus border border-line-strong bg-raised px-3 py-2 font-mono text-xs text-ink"
            placeholder="Text to hash" aria-label="Text to hash"
          />
          <button
            type="button"
            onClick={computeSha256}
            className="cv-focus min-h-10 cursor-pointer rounded-lg bg-primary px-4 text-sm font-medium text-primary-ink hover:bg-primary/90"
          >
            Hash
          </button>
        </div>
        {shaDigest ? (
          <div role="status" className="mt-2 break-all rounded-lg bg-canvas p-2.5 font-mono text-xs text-ink">{shaDigest}</div>
        ) : null}
      </div>

      <div className="rounded-card border border-line bg-surface p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
          <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Weak RSA inspector</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="rsa-p" className="mb-1 block text-[13px] text-ink-2">Prime p</label>
            <input
              id="rsa-p"
              type="number"
              value={rsaP}
              onChange={(e) => setRsaP(Number(e.target.value))}
              className="w-full rounded cv-focus cv-focus border border-line-strong bg-raised px-2.5 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label htmlFor="rsa-q" className="mb-1 block text-[13px] text-ink-2">Prime q</label>
            <input
              id="rsa-q"
              type="number"
              value={rsaQ}
              onChange={(e) => setRsaQ(Number(e.target.value))}
              className="w-full rounded cv-focus cv-focus border border-line-strong bg-raised px-2.5 py-1.5 font-mono text-xs"
            />
          </div>
        </div>
        <div className="mt-3 rounded-lg bg-canvas p-2.5 font-mono text-xs text-ink">
          n = p × q = {rsaP * rsaQ}
          <br />φ(n) = {(rsaP - 1) * (rsaQ - 1)}
        </div>
      </div>
    </div>
  );
}

