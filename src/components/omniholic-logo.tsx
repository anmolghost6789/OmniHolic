import React from "react";
import { cn } from "@/lib/utils";

/**
 * Bespoke minimal orbital monogram for OMNIHOLIC (Omniholic.com).
 */
export function OmniholicLogo({
  size = "md",
  showWordmark = true,
  className,
}: {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  className?: string;
}) {
  const box = size === "sm" ? "h-7 w-7 rounded-lg" : size === "lg" ? "h-10 w-10 rounded-xl" : "h-8 w-8 rounded-[9px]";
  const iconSize = size === "sm" ? 16 : size === "lg" ? 22 : 18;

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-[#1D1D1F] to-[#3A3A40] text-white shadow-sm dark:from-[#F5F5F7] dark:to-[#D2D2D7] dark:text-[#0B0B0D]",
          box
        )}
        aria-hidden="true"
      >
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="12" cy="12" r="2.2" fill="#0071E3" />
          <path
            d="M4.5 12C4.5 8.5 7.8 6 12 6"
            stroke="#38BDF8"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.85"
          />
        </svg>
      </span>
      {showWordmark && (
        <span className="font-display text-[15px] font-bold tracking-[0.06em] text-fg">
          OMNIHOLIC
        </span>
      )}
    </span>
  );
}
