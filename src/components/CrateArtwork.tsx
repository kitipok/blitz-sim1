"use client";

import React from "react";
import { ContainerDef } from "@/data/containers";
import { TANKS_BY_ID } from "@/data/tanks";

interface CrateArtworkProps {
  container: ContainerDef;
  compact?: boolean;
}

export default function CrateArtwork({ container, compact }: CrateArtworkProps) {
  const { primary, secondary, glow, trim, emblem } = container.visual;

  // Real container artwork (transparent PNG icons)
  if (container.icon) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-lg border ${compact ? "h-24 w-full" : "h-36 w-full"}`}
        style={{
          background: `radial-gradient(circle at 50% 42%, ${primary}, ${secondary} 78%)`,
          borderColor: `${glow}33`,
          boxShadow: "inset 0 0 22px rgba(0,0,0,0.45)",
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{ background: `radial-gradient(circle at 50% 45%, ${glow}, transparent 65%)` }}
        />
        <img
          src={container.icon}
          alt={container.name}
          draggable={false}
          className={`relative select-none object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.85)] ${compact ? "h-[86%] w-[86%]" : "h-[92%] w-[80%]"}`}
        />
        <span
          className="absolute left-2 top-2 z-20 rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
          style={{ backgroundColor: `${secondary}e6`, color: glow, border: `1px solid ${glow}66` }}
        >
          {container.visual.badge}
        </span>
      </div>
    );
  }
  const featured = container.featuredTankIds
    .map((id) => TANKS_BY_ID[id])
    .filter(Boolean)
    .slice(0, 2);

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-lg border ${
        compact ? "h-24 w-full" : "h-36 w-full"
      }`}
      style={{
        background: `radial-gradient(circle at 50% 35%, ${primary}, ${secondary} 78%)`,
        borderColor: `${glow}2e`,
        boxShadow: `inset 0 0 22px rgba(0,0,0,0.45)`,
      }}
    >
      {/* Background radial light (subtle) */}
      <div
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${glow}, transparent 68%)`,
        }}
      />

      {/* Military crate SVG */}
      <svg
        viewBox="0 0 180 120"
        className={`relative z-10 drop-shadow-[0_12px_16px_rgba(0,0,0,0.85)] ${
          compact ? "h-20 w-32" : "h-28 w-44"
        }`}
      >
        <defs>
          <linearGradient id={`lid-${container.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={primary} />
            <stop offset="100%" stopColor={secondary} />
          </linearGradient>
          <linearGradient id={`seam-${container.id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={trim} stopOpacity="0.2" />
            <stop offset="50%" stopColor={glow} stopOpacity="1" />
            <stop offset="100%" stopColor={trim} stopOpacity="0.2" />
          </linearGradient>
        </defs>

        {/* Ground shadow */}
        <ellipse cx="90" cy="108" rx="64" ry="8" fill="#000000" opacity="0.65" />

        {/* Crate Body */}
        <polygon
          points="26,42 154,42 146,102 34,102"
          fill={`url(#lid-${container.id})`}
          stroke={trim}
          strokeWidth="2.5"
        />

        {/* Steel Ribs */}
        <line x1="48" y1="42" x2="52" y2="102" stroke="#0b0f14" strokeWidth="4" />
        <line x1="132" y1="42" x2="128" y2="102" stroke="#0b0f14" strokeWidth="4" />

        {/* Top Lid */}
        <polygon
          points="22,30 158,30 154,44 26,44"
          fill={primary}
          stroke={glow}
          strokeWidth="2"
        />
        <polygon
          points="36,16 144,16 158,30 22,30"
          fill={secondary}
          stroke={trim}
          strokeWidth="2"
        />

        {/* Glowing core seam */}
        <rect
          x="26"
          y="41"
          width="128"
          height="4"
          rx="2"
          fill={`url(#seam-${container.id})`}
        />

        {/* Side Locking Clamps */}
        <rect x="64" y="34" width="12" height="18" rx="2" fill="#1e293b" stroke={glow} strokeWidth="1.5" />
        <rect x="104" y="34" width="12" height="18" rx="2" fill="#1e293b" stroke={glow} strokeWidth="1.5" />

        {/* Center Emblem Plate */}
        <polygon
          points="90,54 108,70 90,88 72,70"
          fill="#0d1219"
          stroke={glow}
          strokeWidth="2.2"
        />
        {emblem === "skull" && (
          <circle cx="90" cy="69" r="7" fill={glow} />
        )}
        {emblem === "star" && (
          <polygon
            points="90,60 93,67 100,67 94,72 96,79 90,75 84,79 86,72 80,67 87,67"
            fill={glow}
          />
        )}
        {emblem === "crown" && (
          <polygon
            points="81,76 81,66 86,71 90,63 94,71 99,66 99,76"
            fill={glow}
          />
        )}
        {emblem === "globe" && (
          <circle cx="90" cy="70" r="8" fill="none" stroke={glow} strokeWidth="2.5" />
        )}
        {(emblem === "diamond" || emblem === "box" || emblem === "shield" || emblem === "lightning") && (
          <polygon points="90,61 97,70 90,79 83,70" fill={glow} />
        )}
      </svg>

      {/* Featured real tank icons peeking in corners */}
      {!compact && featured.length > 0 && (
        <div className="pointer-events-none absolute bottom-1 right-1.5 z-20 flex -space-x-3">
          {featured.map((tank) => (
            <img
              key={tank.id}
              src={tank.icon}
              alt={tank.name}
              className="h-11 w-16 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] opacity-90"
            />
          ))}
        </div>
      )}

      {/* Corner Badge */}
      <span
        className="absolute left-2 top-2 z-20 rounded px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider uppercase shadow"
        style={{
          backgroundColor: `${secondary}e6`,
          color: glow,
          border: `1px solid ${glow}66`,
        }}
      >
        {container.visual.badge}
      </span>
    </div>
  );
}
