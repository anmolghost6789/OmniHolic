"use client";

import React from "react";
import {
  siGooglegemini,
  siAnthropic,
  siPerplexity,
  siElevenlabs,
  siFigma,
  siNotion,
  siNordvpn,
  siSpotify,
  siNetflix,
  siDuolingo,
  siAutodesk,
} from "simple-icons";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, { path: string; hex: string; title: string }> = {
  googlegemini: siGooglegemini,
  anthropic: siAnthropic,
  perplexity: siPerplexity,
  elevenlabs: siElevenlabs,
  figma: siFigma,
  notion: siNotion,
  nordvpn: siNordvpn,
  spotify: siSpotify,
  netflix: siNetflix,
  duolingo: siDuolingo,
  autodesk: siAutodesk,
};

interface BrandMarkProps {
  slug?: string | null;
  brand: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Renders permitted open-source SVG brand paths from `simple-icons` where available,
 * and falls back to a clean monochrome monogram badge (never a fabricated fake logo)
 * for trademarks removed from Simple Icons.
 */
export function BrandMark({ slug, brand, size = "md", className }: BrandMarkProps) {
  const icon = slug ? ICON_MAP[slug.toLowerCase()] : undefined;
  const dims =
    size === "sm"
      ? "h-8 w-8 rounded-md text-[11px]"
      : size === "lg"
      ? "h-12 w-12 rounded-xl text-sm"
      : "h-10 w-10 rounded-lg text-xs";
  const svgSize = size === "sm" ? 16 : size === "lg" ? 24 : 20;

  if (icon) {
    return (
      <div
        aria-hidden="true"
        className={cn(
          "flex shrink-0 items-center justify-center border border-line bg-subtle text-fg transition-colors",
          dims,
          className
        )}
      >
        <svg
          role="img"
          viewBox="0 0 24 24"
          width={svgSize}
          height={svgSize}
          fill="currentColor"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d={icon.path} />
        </svg>
      </div>
    );
  }

  // Clean typographic monogram fallback for brands without a bundled Simple Icons mark
  const initials = brand
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center border border-line bg-subtle font-display font-bold tracking-tight text-fg",
        dims,
        className
      )}
    >
      {initials || "ED"}
    </div>
  );
}
