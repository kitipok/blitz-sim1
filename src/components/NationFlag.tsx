"use client";

import React from "react";
import { Nation } from "@/data/tanks";

interface NationFlagProps {
  nation: Nation;
  className?: string;
  opacity?: number;
}

/**
 * National emblems drawn behind tank icons, in the style used by WoT Blitz:
 * USSR — red banner with a gold star and hammer & sickle;
 * Germany — dark field with the iron cross (Balkenkreuz);
 * Europe — EU blue with a ring of gold stars (kept distinct from Germany).
 */
export default function NationFlag({ nation, className = "", opacity = 0.22 }: NationFlagProps) {
  const common = {
    className,
    style: { opacity },
    preserveAspectRatio: "none",
    viewBox: "0 0 60 40",
    "aria-hidden": true,
  } as const;

  const stripes = (colors: string[], horizontal = true) => (
    <svg {...common}>
      {colors.map((c, i) => (
        <rect
          key={i}
          x={horizontal ? 0 : (i * 60) / colors.length}
          y={horizontal ? (i * 40) / colors.length : 0}
          width={horizontal ? 60 : 60 / colors.length}
          height={horizontal ? 40 / colors.length : 40}
          fill={c}
        />
      ))}
    </svg>
  );

  switch (nation) {
    case "ussr":
      return (
        <svg {...common}>
          {/* Deep crimson field, big centred gold star with hammer & sickle —
              distinct from China's corner-star flag */}
          <rect width="60" height="40" fill="#8f1d16" />
          <rect width="60" height="40" fill="url(#ussrShade)" opacity="0.35" />
          <defs>
            <radialGradient id="ussrShade" cx="0.5" cy="0.45" r="0.9">
              <stop offset="0%" stopColor="#c8352a" />
              <stop offset="100%" stopColor="#5c0f0b" />
            </radialGradient>
          </defs>
          <path
            d="M30 5l5.4 14.4 15.3 1.1-11.7 9.5 3.6 14.8L30 36.4l-12.6 8.4 3.6-14.8L9.3 20.5l15.3-1.1z"
            fill="#f2c94c"
            stroke="#7a5b12"
            strokeWidth="1"
          />
          {/* Hammer & sickle over the star */}
          <g stroke="#3a2b05" strokeWidth="2.4" fill="none" strokeLinecap="round">
            <path d="M24 31l12-12" />
            <path d="M36 19c5-1 9 2 9 6-2.5-2.5-5.5-3.5-8.5-2.8" />
          </g>
        </svg>
      );
    case "germany":
      return (
        <svg {...common}>
          {/* Black-red-gold tricolour (horizontal), with soft cloth shading */}
          <rect width="60" height="13.4" fill="#0d0d0d" />
          <rect y="13.3" width="60" height="13.4" fill="#d00f14" />
          <rect y="26.6" width="60" height="13.4" fill="#f7c600" />
          <rect width="60" height="40" fill="url(#deShade)" opacity="0.35" />
          <defs>
            <linearGradient id="deShade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.7" />
              <stop offset="55%" stopColor="#000000" stopOpacity="0" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.7" />
            </linearGradient>
          </defs>
        </svg>
      );
    case "usa":
      return (
        <svg {...common}>
          <rect width="60" height="40" fill="#e7e7e7" />
          {[0, 2, 4, 6].map((i) => (
            <rect key={i} y={(i * 40) / 8} width="60" height={40 / 8} fill="#a8231c" />
          ))}
          <rect width="28" height="20" fill="#25416e" />
          <path d="M14 4l1.8 3.8 4.2.5-3.1 2.9.8 4.1-3.7-2.1-3.7 2.1.8-4.1-3.1-2.9 4.2-.5z" fill="#f4f6f8" />
        </svg>
      );
    case "uk":
      return (
        <svg {...common}>
          <rect width="60" height="40" fill="#1f3a63" />
          <path d="M0 0 L60 40 M60 0 L0 40" stroke="#e7e7e7" strokeWidth="8" />
          <path d="M0 0 L60 40 M60 0 L0 40" stroke="#a8231c" strokeWidth="4" />
          <path d="M30 0 V40 M0 20 H60" stroke="#e7e7e7" strokeWidth="11" />
          <path d="M30 0 V40 M0 20 H60" stroke="#a8231c" strokeWidth="6" />
        </svg>
      );
    case "france":
      return stripes(["#25416e", "#e7e7e7", "#a8231c"], false);
    case "euro":
      return (
        <svg {...common}>
          <rect width="60" height="40" fill="#1d3a6e" />
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
            const cx = 30 + Math.cos(a) * 12;
            const cy = 20 + Math.sin(a) * 12;
            return (
              <path
                key={i}
                d={`M${cx} ${cy - 2.2}l1.3 2.7 2.9.2-2.2 1.9.7 2.8-2.7-1.5-2.7 1.5.7-2.8-2.2-1.9 2.9-.2z`}
                fill="#e8c25a"
              />
            );
          })}
        </svg>
      );
    case "china":
      return (
        <svg {...common}>
          <rect width="60" height="40" fill="#a8231c" />
          <path d="M13 6.5l2.5 6.6 7 .4-5.4 4.4 2 6.8-6.1-3.9-6.1 3.9 2-6.8L3.5 13.1l7-.4z" fill="#e8c25a" />
          <path d="M26 12l1 2.4 2.6.2-2 1.7.7 2.5-2.3-1.4-2.3 1.4.7-2.5-2-1.7 2.6-.2z" fill="#e8c25a" />
          <path d="M30 19l1 2.4 2.6.2-2 1.7.7 2.5-2.3-1.4-2.3 1.4.7-2.5-2-1.7 2.6-.2z" fill="#e8c25a" />
          <path d="M28 27l1 2.4 2.6.2-2 1.7.7 2.5-2.3-1.4-2.3 1.4.7-2.5-2-1.7 2.6-.2z" fill="#e8c25a" />
        </svg>
      );
    case "japan":
      return (
        <svg {...common}>
          <rect width="60" height="40" fill="#e7e7e7" />
          <circle cx="30" cy="20" r="10" fill="#b3271e" />
        </svg>
      );
    case "hybrid":
    default:
      return (
        <svg {...common}>
          <rect width="60" height="40" fill="#2b2233" />
          <path d="M30 6 L54 20 L30 34 L6 20 Z" fill="#5e3b73" opacity="0.8" />
          <path d="M30 12 L45 20 L30 28 L15 20 Z" fill="#8c5aa8" opacity="0.55" />
          <circle cx="30" cy="20" r="3" fill="#d8b4fe" opacity="0.8" />
        </svg>
      );
  }
}
