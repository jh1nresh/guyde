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
        {/* Flat geometric optical aperture / viewfinder reticle */}
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" />
        <line x1="12" y1="1.5" x2="12" y2="5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="12" y1="18.5" x2="12" y2="22.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="1.5" y1="12" x2="5.5" y2="12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="18.5" y1="12" x2="22.5" y2="12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="12" cy="12" r="2.25" fill="currentColor" />
      </svg>
      {showWordmark && (
        <span className="text-[16px] font-medium leading-none tracking-[-0.015em]">
          Guyde
        </span>
      )}
    </span>
  );
}
