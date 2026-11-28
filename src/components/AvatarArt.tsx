"use client";

import React from "react";
import { AvatarArtId, getCosmetic } from "@/data/cosmetics";

interface AvatarArtProps {
  avatarId?: string | null;
  size?: number;
  className?: string;
  locked?: boolean;
}

const FRAMES: Record<string, { bg: string; ring: string }> = {
  common: { bg: "#1b222c", ring: "#5a6673" },
  rare: { bg: "#14251c", ring: "#48bb78" },
  epic: { bg: "#1e1a2c", ring: "#9f7aea" },
  legendary: { bg: "#2a1e10", ring: "#ed8936" },
};

export default function AvatarArt({ avatarId, size = 40, className = "", locked }: AvatarArtProps) {
  const cosmetic = getCosmetic(avatarId);
  const art = (cosmetic?.avatarArt ?? "helmet") as AvatarArtId;
  const frame = FRAMES[cosmetic?.rarity ?? "common"] ?? FRAMES.common;

  // Real WoT Blitz avatar artwork
  if (cosmetic?.image) {
    return (
      <span
        className={`relative inline-flex items-center justify-center overflow-hidden rounded-full ${className}`}
        style={{
          width: size,
          height: size,
          backgroundColor: frame.bg,
          border: `2px solid ${frame.ring}`,
          filter: locked ? "grayscale(1) brightness(0.55)" : undefined,
        }}
      >
        <img
          src={cosmetic.image}
          alt={cosmetic.name}
          draggable={false}
          className="h-full w-full object-cover"
          loading="eager"
        />
      </span>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={className}
      style={{ filter: locked ? "grayscale(1) brightness(0.55)" : undefined }}
      aria-hidden
    >
      <circle cx="24" cy="24" r="23" fill={frame.bg} />
      <circle cx="24" cy="24" r="22" fill="none" stroke={frame.ring} strokeWidth="1.6" opacity="0.85" />
      {art === "helmet" && (
        <g>
          <path d="M13 26c0-7 5-12 11-12s11 5 11 12v4H13z" fill="#4b5563" />
          <path d="M13 30h22v4a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3z" fill="#374151" />
          <rect x="17" y="22" width="14" height="4.5" rx="2" fill="#1f2937" />
          <circle cx="35" cy="20" r="2.2" fill="#9ca3af" />
        </g>
      )}
      {art === "star" && (
        <path
          d="M24 8l4.9 10.4 11.4 1.5-8.3 7.9 2.1 11.3L24 33.7l-10.1 5.4 2.1-11.3-8.3-7.9 11.4-1.5z"
          fill="#d94a3d"
          stroke="#f3d9a4"
          strokeWidth="1.1"
        />
      )}
      {art === "gear" && (
        <g fill="#8b98a6">
          <path d="M22 8h4l.7 4 3.3 1.4 3.2-2.3 2.8 2.8-2.3 3.2 1.4 3.3 4 .7v4l-4 .7-1.4 3.3 2.3 3.2-2.8 2.8-3.2-2.3-3.3 1.4-.7 4h-4l-.7-4-3.3-1.4-3.2 2.3-2.8-2.8 2.3-3.2-1.4-3.3-4-.7v-4l4-.7 1.4-3.3-2.3-3.2 2.8-2.8 3.2 2.3 3.3-1.4z" />
          <circle cx="24" cy="24" r="6" fill="#20262e" />
        </g>
      )}
      {art === "crosshair" && (
        <g stroke="#7dd3fc" strokeWidth="2" fill="none">
          <circle cx="24" cy="24" r="12" />
          <circle cx="24" cy="24" r="3" fill="#7dd3fc" stroke="none" />
          <path d="M24 5v8M24 35v8M5 24h8M35 24h8" />
        </g>
      )}
      {art === "skull" && (
        <g>
          <path d="M24 9c7 0 12 5 12 12 0 4-2 6-2 9v3H14v-3c0-3-2-5-2-9 0-7 5-12 12-12z" fill="#e2e8f0" />
          <circle cx="19" cy="22" r="3.2" fill="#1f2937" />
          <circle cx="29" cy="22" r="3.2" fill="#1f2937" />
          <path d="M22 29h4l-2 4z" fill="#1f2937" />
          <rect x="18" y="34" width="3" height="4" fill="#cbd5e1" />
          <rect x="23" y="34" width="3" height="4" fill="#cbd5e1" />
          <rect x="28" y="34" width="3" height="4" fill="#cbd5e1" />
        </g>
      )}
      {art === "wreath" && (
        <g>
          <path d="M12 34c-4-6-3-14 3-19" stroke="#48bb78" strokeWidth="3" fill="none" />
          <path d="M36 34c4-6 3-14-3-19" stroke="#48bb78" strokeWidth="3" fill="none" />
          <path d="M10 30c2-1 4 0 5 2M12 24c2-1 4 0 5 2M15 18c2-1 4 0 5 2M38 30c-2-1-4 0-5 2M36 24c-2-1-4 0-5 2M33 18c-2-1-4 0-5 2" stroke="#68d391" strokeWidth="2" fill="none" />
          <path d="M24 14l2.6 5.6 6.1.8-4.4 4.3 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.4-4.3 6.1-.8z" fill="#f0b34a" />
        </g>
      )}
      {art === "eagle" && (
        <g fill="#d9a441">
          <path d="M24 12l3 5 8-2-4 6 7 3-8 2 1 7-6-4-6 4 1-7-8-2 7-3-4-6 8 2z" />
          <path d="M10 30c6 4 12 6 14 8 2-2 8-4 14-8-6 1-9 3-14 5-5-2-8-4-14-5z" fill="#b5832f" />
        </g>
      )}
      {art === "tiger" && (
        <g>
          <circle cx="24" cy="25" r="12" fill="#e08c2b" />
          <path d="M15 18l4-5 2 5zM33 18l-4-5-2 5z" fill="#e08c2b" />
          <path d="M18 20l3 3M27 20l-3 3M24 16v5M19 30l2-2M29 30l-2-2" stroke="#2b1d10" strokeWidth="1.8" />
          <circle cx="20" cy="24" r="1.8" fill="#2b1d10" />
          <circle cx="28" cy="24" r="1.8" fill="#2b1d10" />
          <path d="M22 30h4l-2 3z" fill="#2b1d10" />
        </g>
      )}
      {art === "crown" && (
        <g>
          <path d="M10 32l2-16 7 7 5-11 5 11 7-7 2 16z" fill="#f0b34a" stroke="#8a5a12" strokeWidth="1.2" />
          <rect x="10" y="32" width="28" height="5" rx="2" fill="#d99a2b" />
          <circle cx="17" cy="18" r="2" fill="#f7e7b0" />
          <circle cx="31" cy="18" r="2" fill="#f7e7b0" />
          <circle cx="24" cy="14" r="2" fill="#f7e7b0" />
        </g>
      )}
      {art === "reactor" && (
        <g>
          <circle cx="24" cy="24" r="13" fill="#0f2a2a" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="24" cy="24" r="7" fill="#22d3ee" opacity="0.85" />
          <circle cx="24" cy="24" r="3" fill="#ecfeff" />
          <g stroke="#38bdf8" strokeWidth="1.6">
            <path d="M24 6v4M24 38v4M6 24h4M38 24h4M11 11l3 3M34 34l3 3M37 11l-3 3M14 34l-3 3" />
          </g>
        </g>
      )}
    </svg>
  );
}
