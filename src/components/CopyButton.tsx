"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({
  text,
  label = "Copy",
  tone = "ink",
  className = "",
}: {
  text: string;
  label?: string;
  tone?: "ink" | "graphite";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const surfaceClasses =
    tone === "graphite"
      ? "border-[rgba(237,237,237,0.08)] bg-[#232325] text-[#EDEDED] hover:border-[rgba(237,237,237,0.16)] hover:bg-[#2A2A2D]"
      : "border-[rgba(238,240,245,0.08)] bg-[#1A1E28] text-[#EEF0F5] hover:border-[rgba(238,240,245,0.16)] hover:bg-[#222736]";

  const iconMuted = tone === "graphite" ? "text-[#85858B]" : "text-[#7A8296]";

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/50 ${surfaceClasses} ${className}`}
    >
      {copied ? (
        <>
          <Check className="h-4 w-4 text-[#4CC38A]" strokeWidth={1.5} />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy className={`h-4 w-4 ${iconMuted}`} strokeWidth={1.5} />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
