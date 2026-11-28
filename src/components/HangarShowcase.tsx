"use client";

import { memo } from "react";
import { getHangarCosmetic } from "@/data/cosmetics";
import type { TankDef } from "@/data/tanks";

/** The garage uses the very same vehicle render as the fleet carousel. */
export default memo(function HangarShowcase({tank,hangarBgId}:{tank:TankDef;hangarBgId?:string}) {
  const bg = getHangarCosmetic(hangarBgId);
  return <div className="showcase-scene" aria-hidden="true">
    <div className="scene-photo" style={{backgroundImage:bg.image ? `url(${bg.image})` : bg.gradient}}/>
    <div className="scene-lights"/><div className="tank-contact-shadow"/>
    <img className="showcase-tank" src={tank.icon} alt="" draggable={false} decoding="sync" fetchPriority="high" />
  </div>;
});
