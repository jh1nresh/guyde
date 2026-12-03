import React from "react";

export function GuydeLogo({ size = 26, showWordmark = true }: { size?: number; showWordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="8" fill="#17171D" stroke="rgba(255,255,255,0.14)" />
        <circle cx="16" cy="16" r="10" stroke="#FF5A36" strokeOpacity="0.35" strokeWidth="1.75" />
        <circle cx="16" cy="16" r="5.5" fill="#FF5A36" />
        <circle cx="16" cy="16" r="2" fill="#FFF7F5" />
      </svg>
      {showWordmark && (
        <span className="font-semibold tracking-tight text-[#F5F5F7] text-[17px]">
          Guyde
        </span>
      )}
    </span>
  );
}
