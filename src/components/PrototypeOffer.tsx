"use client";
import { ChevronDown, Coins, Diamond, LockKeyhole, Settings2 } from "lucide-react";
import { type DonationOffer } from "@/data/donationOffers";
import { CONTAINERS_BY_ID } from "@/data/containers";
import { CLASS_META, NATION_META, TIER_ROMAN, gunLimits, type TankDef } from "@/data/tanks";
import NationFlag from "./NationFlag";

export default function PrototypeOffer({offer,tank,settings,configured,busy,price,buy}: {
  offer:DonationOffer;tank:TankDef;settings:()=>void;configured:boolean;busy:boolean;price:number;buy:()=>void;
}) {
  const serial=tank.id==="projet-murat"?"01":"02";
  const arc=gunLimits(tank);
  return <article className="prototype-offer exclusive-offer">
    <header><span className="prototype-stamp"><Diamond size={12}/> ДОНАТНЫЙ ЭКСКЛЮЗИВ</span><button onClick={settings} aria-label={`Настройки набора ${tank.name}`} title="Настройки набора"><Settings2 size={15}/></button></header>
    <div className="prototype-render"><div className="prototype-grid-lines"/><span className="prototype-series">ATELIER SERIES <b>№ {serial}</b></span><span className="prototype-roman">{TIER_ROMAN[tank.tier]}</span><img src={tank.icon} alt={tank.name}/><span className="prototype-render-caption"><NationFlag nation={tank.nation} opacity={0.95} className="small-flag"/>{NATION_META[tank.nation].name.toUpperCase()}</span></div>
    <div className="prototype-info"><div className="prototype-type">{TIER_ROMAN[tank.tier]} уровень <i/> {CLASS_META[tank.tankClass].label} <i/> Коллекционный</div><h3>{tank.name}</h3>
    <p>{tank.description}</p><div className="prototype-stats"><span>УРОН В БАРАБАНЕ <b>{tank.stats.alpha} × {tank.stats.clipSize}</b></span><span>ПРОБИТИЕ <b>{tank.stats.penetration} <small>мм</small></b></span><span>УВН <b>−{arc.down}° / +{arc.up}°</b></span></div>
    <details className="prototype-contents"><summary><Coins size={13}/><b>{offer.gold.toLocaleString("ru-RU")} золота</b> · {offer.containers.reduce((n,c)=>n+c.quantity,0)} конт.<ChevronDown size={13}/></summary>
    <div className="prototype-loot"><span>{tank.name} · гарантированно</span><span>{offer.credits.toLocaleString("ru-RU")} серебра</span><span>{offer.freeXp.toLocaleString("ru-RU")} св. опыта</span>{offer.snowGlobes&&<span>Снежный шар ×{offer.snowGlobes}</span>}{offer.mysteryCerts&&<span>Мистический сертификат ×{offer.mysteryCerts}</span>}{offer.containers.map(c=><span key={c.id}>{CONTAINERS_BY_ID[c.id].name} ×{c.quantity}</span>)}</div></details>
    <footer><div><small>СТОИМОСТЬ НАБОРА</small><strong>{price.toLocaleString("ru-RU")} ₽</strong></div><button disabled={busy} onClick={buy} title={configured?"Перейти к оплате":"Открыть настройки и добавить ссылку оплаты"}><LockKeyhole size={12}/> {configured?"Купить набор":"Настроить оплату"}</button></footer></div>
  </article>;
}
