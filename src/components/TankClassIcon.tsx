"use client";

import React from "react";
import { TankClass, TankRarity, RARITY_META } from "@/data/tanks";

interface TankClassIconProps {
  tankClass: TankClass;
  rarity?: TankRarity;
  size?: number;
}

export default function TankClassIcon({
  tankClass,
  rarity = "researchable",
  size = 18,
}: TankClassIconProps) {
  const color =
    rarity === "collectible"
      ? RARITY_META.collectible.color
      : rarity === "premium"
        ? RARITY_META.premium.color
        : "#e2e8f0";

  if (tankClass === "TD") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className="shrink-0 drop-shadow"
      >
        <polygon points="3,5 21,5 12,21" fill={color} stroke="#0f172a" strokeWidth="1.5" />
      </svg>
    );
  }

  if (tankClass === "LT") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className="shrink-0 drop-shadow"
      >
        <polygon points="12,3 21,12 12,21 3,12" fill={color} stroke="#0f172a" strokeWidth="1.5" />
      </svg>
    );
  }

  if (tankClass === "MT") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className="shrink-0 drop-shadow"
      >
        <polygon points="12,3 21,12 12,21 3,12" fill={color} stroke="#0f172a" strokeWidth="1.5" />
        <line x1="7" y1="12" x2="17" y2="12" stroke="#0f172a" strokeWidth="2.2" />
      </svg>
    );
  }

  // HT: Heavy Tank (three-stripe diamond)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className="shrink-0 drop-shadow"
    >
      <polygon points="12,3 21,12 12,21 3,12" fill={color} stroke="#0f172a" strokeWidth="1.5" />
      <line x1="8" y1="9.5" x2="16" y2="9.5" stroke="#0f172a" strokeWidth="2" />
      <line x1="8" y1="14.5" x2="16" y2="14.5" stroke="#0f172a" strokeWidth="2" />
    </svg>
  );
}
