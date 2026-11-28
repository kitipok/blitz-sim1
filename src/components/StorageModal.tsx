"use client";

import React from "react";
import { CONTAINERS } from "@/data/containers";
import { TANKS_BY_ID, TIER_ROMAN } from "@/data/tanks";
import CrateArtwork from "./CrateArtwork";
import { Archive, Package, RotateCcw, Ticket, X } from "lucide-react";

interface StorageModalProps {
  inventoryContainers: { containerId: string; quantity: number }[];
  mysteryCerts: number;
  pityMystery1: number;
  pityMystery2: number;
  soldCollectibles: { id: number; tankId: string; restoreCostGold: number }[];
  ownedTankIds: Set<string>;
  gold: number;
  busy: boolean;
  onOpenFromStorage: (containerId: string, quantity: number) => void;
  onUseCertificate: (quantity: number) => void;
  onRestoreTank: (tankId: string) => void;
  onClose: () => void;
}

export default function StorageModal({
  inventoryContainers,
  mysteryCerts,
  pityMystery1,
  pityMystery2,
  soldCollectibles,
  ownedTankIds,
  gold,
  busy,
  onOpenFromStorage,
  onUseCertificate,
  onRestoreTank,
  onClose,
}: StorageModalProps) {
  const restorable = soldCollectibles.filter(
    (s) => TANKS_BY_ID[s.tankId] && !ownedTankIds.has(s.tankId)
  );
  const totalCrates = inventoryContainers.reduce((a, b) => a + b.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0f141b] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Archive className="h-5 w-5 text-sky-300" />
            <div>
              <h3 className="text-base font-black text-white">Склад командира</h3>
              <p className="text-[11px] text-slate-400">
                Контейнеры: {totalCrates} • Сертификаты: {mysteryCerts}
                {restorable.length > 0 ? ` • К восстановлению: ${restorable.length}` : ""}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {mysteryCerts > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-300/30 bg-teal-400/[0.08] p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-teal-400/15 text-teal-100">
                  <Ticket className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-black text-teal-50">
                    Мистические сертификаты ×{mysteryCerts}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Гарантированная премиум или коллекционная машина V–X ур., которой ещё нет в Ангаре
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  disabled={busy}
                  onClick={() => {
                    onClose();
                    onUseCertificate(1);
                  }}
                  className="rounded-lg bg-gradient-to-b from-[#2fb8a6] to-[#16806f] px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 disabled:opacity-50"
                >
                  Открыть ×1
                </button>
                {mysteryCerts > 1 && (
                  <button
                    disabled={busy}
                    onClick={() => {
                      onClose();
                      onUseCertificate(Math.min(mysteryCerts, 10));
                    }}
                    className="rounded-lg border border-teal-300/40 bg-teal-400/10 px-3 py-2 text-xs font-black text-teal-100 hover:bg-teal-400/20 disabled:opacity-50"
                  >
                    Все ({Math.min(mysteryCerts, 10)})
                  </button>
                )}
              </div>
            </div>
          )}

          {inventoryContainers.length === 0 && mysteryCerts === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-black/25 p-8 text-center">
              <Package className="mx-auto h-10 w-10 text-slate-500" />
              <div className="mt-2 text-sm font-bold text-slate-200">
                На складе пока нет контейнеров
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Сюда попадают Чёрные ящики II–X, Мистические контейнеры II–III, сертификаты и трофеи за победы в боях.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {inventoryContainers.map(({ containerId, quantity }) => {
                const def = CONTAINERS.find((c) => c.id === containerId);
                if (!def) return null;
                return (
                  <div
                    key={containerId}
                    className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#131a23] p-3.5"
                  >
                    <div>
                      <CrateArtwork container={def} compact />
                      <div className="mt-2.5 flex items-center justify-between">
                        <h4 className="text-sm font-black text-white">{def.name}</h4>
                        <span className="rounded bg-sky-500/20 px-2 py-0.5 text-xs font-black text-sky-200">
                          ×{quantity}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">{def.subtitle}</p>
                      {def.id === "mystery-box-1" && (
                        <p className="mt-1 text-[10px] font-bold text-purple-200">
                          Гарантия II: {pityMystery1}/10
                        </p>
                      )}
                      {def.id === "mystery-box-2" && (
                        <p className="mt-1 text-[10px] font-bold text-purple-200">
                          Гарантия III: {pityMystery2}/10
                        </p>
                      )}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        disabled={busy}
                        onClick={() => {
                          onClose();
                          onOpenFromStorage(containerId, 1);
                        }}
                        className="flex-1 rounded-lg bg-gradient-to-b from-[#e8831f] to-[#c2620c] py-2 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 disabled:opacity-50"
                      >
                        Открыть
                      </button>
                      {quantity > 1 && (
                        <button
                          disabled={busy}
                          onClick={() => {
                            onClose();
                            onOpenFromStorage(containerId, Math.min(5, quantity));
                          }}
                          className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs font-black text-amber-200 hover:bg-amber-500/20 disabled:opacity-50"
                        >
                          ×{Math.min(5, quantity)}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {restorable.length > 0 && (
            <div className="border-t border-white/10 pt-4">
              <div className="mb-2.5 text-xs font-black uppercase tracking-wider text-sky-200">
                Восстановление проданных коллекционных танков
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {restorable.map((item) => {
                  const t = TANKS_BY_ID[item.tankId];
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl border border-sky-400/25 bg-[#111b27] p-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={t.icon}
                          alt={t.name}
                          className="h-10 w-16 object-contain"
                        />
                        <div>
                          <div className="text-xs font-black text-sky-100">
                            {TIER_ROMAN[t.tier]} {t.name}
                          </div>
                          <div className="text-[11px] font-bold text-amber-200">
                            {item.restoreCostGold.toLocaleString("ru-RU")} золота
                          </div>
                        </div>
                      </div>
                      <button
                        disabled={busy || gold < item.restoreCostGold}
                        onClick={() => onRestoreTank(t.id)}
                        className="flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-black text-white hover:bg-sky-500 disabled:opacity-40"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Вернуть
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
