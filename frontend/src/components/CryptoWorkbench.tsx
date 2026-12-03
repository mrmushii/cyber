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
      return String.fromCharCode(((ch.charCodeAt(0) - base - shift + 26) % 26) + base);
    });
  };

  const computeSha256 = async () => {
    const enc = new TextEncoder().encode(shaInput);
    const buf = await window.crypto.subtle.digest("SHA-256", enc);
    const hex = Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    setShaDigest(hex);
  };

  return (
    <div className="space-y-5 text-slate-100">
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-400">
          <KeyRound className="h-4 w-4" />
          <span>1. Caesar / Shift Cipher Decoder</span>
        </div>
        <label className="block text-xs text-slate-400 mb-1">Ciphertext</label>
        <input
          value={caesarInput}
          onChange={(e) => setCaesarInput(e.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100"
        />
        <div className="mt-3 flex items-center gap-3">
          <label className="text-xs text-slate-400">Shift:</label>
          <input
            type="number"
            min={0}
            max={25}
            value={caesarShift}
            onChange={(e) => setCaesarShift(Number(e.target.value))}
            className="w-20 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs"
          />
        </div>
        <div className="mt-3 rounded bg-slate-950 p-2.5 font-mono text-xs text-emerald-300">
          Decoded: {decodeCaesar(caesarInput, caesarShift)}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-400">
          <Hash className="h-4 w-4" />
          <span>2. Web Crypto SHA-256 Digest</span>
        </div>
        <div className="flex gap-2">
          <input
            value={shaInput}
            onChange={(e) => setShaInput(e.target.value)}
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100"
            placeholder="Wordlist candidate..."
          />
          <button
            type="button"
            onClick={computeSha256}
            className="cursor-pointer rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-500"
          >
            Hash
          </button>
        </div>
        {shaDigest ? (
          <div className="mt-2 break-all rounded bg-slate-950 p-2 font-mono text-xs text-emerald-300">{shaDigest}</div>
        ) : null}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-400">
          <Lock className="h-4 w-4" />
          <span>3. Weak RSA Inspector</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Prime p</label>
            <input
              type="number"
              value={rsaP}
              onChange={(e) => setRsaP(Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Prime q</label>
            <input
              type="number"
              value={rsaQ}
              onChange={(e) => setRsaQ(Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs"
            />
          </div>
        </div>
        <div className="mt-3 rounded bg-slate-950 p-2.5 font-mono text-xs text-emerald-300">
          n = p × q = {rsaP * rsaQ} · φ(n) = {(rsaP - 1) * (rsaQ - 1)}
        </div>
      </div>
    </div>
  );
}

