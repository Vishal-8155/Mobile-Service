"use client";

import { useState } from "react";
import { Check, Copy, Eye, EyeOff } from "lucide-react";

export function PasswordRevealCell({
  password,
  fallbackText = "— (reset to view)",
}: {
  password: string | null;
  fallbackText?: string;
}) {
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!password) {
    return <span className="text-[11px] text-zinc-400">{fallbackText}</span>;
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(password!);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="inline-flex items-center gap-1.5 font-mono text-[11px]">
      <span className="rounded bg-zinc-100 px-2 py-0.5 text-zinc-800">
        {visible ? password : "••••••••"}
      </span>
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
      >
        {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </button>
      <button
        type="button"
        onClick={handleCopy}
        aria-label="Copy password"
        className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
}
