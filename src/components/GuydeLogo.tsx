import React from "react";

export function GuydeLogo({
  size = 20,
  showWordmark = true,
  tone = "ink",
}: {
  size?: number;
  showWordmark?: boolean;
  tone?: "ink" | "graphite";
}) {
  const colorClass = tone === "graphite" ? "text-[#EDEDED]" : "text-[#EEF0F5]";
  return (
    <span className={`inline-flex items-center gap-2 select-none ${colorClass}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Optical step-reticle arc (open bottom-right quadrant for directional click pointer) */}
        <path
          d="M11 19A8 8 0 1 1 19 11"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
        />
        {/* Cardinal precision reticle ticks */}
        <line x1="11" y1="1.5" x2="11" y2="5" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
        <line x1="1.5" y1="11" x2="5" y2="11" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
        <line x1="17" y1="11" x2="20.5" y2="11" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
        <line x1="11" y1="17" x2="11" y2="20.5" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
        {/* Single sky-blue clickable hotspot center dot */}
        <circle cx="11" cy="11" r="2.5" fill="#38BDF8" />
        {/* Minimalist directional click pointer notch */}
        <path
          d="M14.25 14.25L16.6 22.25L18.4 18.4L22.25 16.6L14.25 14.25Z"
          fill="currentColor"
        />
      </svg>
      {showWordmark && (
        <span className="text-[16px] font-medium leading-none tracking-[-0.015em]">
          Guyde
        </span>
      )}
    </span>
  );
}
