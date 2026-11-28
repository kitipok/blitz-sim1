import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { containerDrops, players, playerTanks, soldCollectibles } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getFullPlayerState, getOrCreatePlayerId, unlockCosmetic } from "@/lib/player";
import { addContainerToInventory, OpenOutcome } from "@/lib/openContainer";
import {
  CHARMS_NEEDED,
  CHESTS,
  EVENT_NAME,
  GLOBE_GOLD_PRIZE,
  GLOBE_TABLE,
  STAGES,
  rewardLabels,
} from "@/data/snowEvent";
import { EVENT_TANK_ID, TANKS_BY_ID, formatTankValue, getTankValue } from "@/data/tanks";
import { COSMETICS_BY_ID } from "@/data/cosmetics";

export const dynamic = "force-dynamic";

const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const round = (v: number, step: number) => Math.round(v / step) * step;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export async function POST(req: NextRequest) {
  try {
    const playerId = await getOrCreatePlayerId();
    const body = await req.json().catch(() => ({}));

    const [p] = await db.select().from(players).where(eq(players.id, playerId)).limit(1);
    if (!p) return NextResponse.json({ error: "Профиль не найден" }, { status: 404 });

    let gold = p.gold;
    let credits = p.credits;
    let freeXp = p.freeXp;
    let lights = p.eventLights;
    let globes = p.snowGlobes;
    let charms = p.globeCharms;
    let stage = p.eventStage;

    const ownedRows = await db
      .select({ tankId: playerTanks.tankId })
      .from(playerTanks)
      .where(eq(playerTanks.playerId, playerId));
    const owned = new Set(ownedRows.map((r) => r.tankId));

    // Give a tank; duplicates are compensated with their full value
    const giveTank = async (tankId: string) => {
      const tank = TANKS_BY_ID[tankId];
      if (owned.has(tankId)) {
        const v = getTankValue(tank);
        gold += v.gold;
        credits += v.credits;
        await db.insert(containerDrops).values({
          playerId,
          containerId: "snow-globe",
          rewardType: "tank",
          rewardId: tankId,
          rewardName: `${tank.name} — повтор, компенсация ${formatTankValue(v)}`,
          rewardAmount: v.gold || v.credits,
          rarity: tank.rarity,
          isCompensation: true,
        });
        return { tank, isCompensation: true, compensationGold: v.gold, compensationCredits: v.credits };
      }
      owned.add(tankId);
      await db.insert(playerTanks).values({ playerId, tankId });
      await db
        .delete(soldCollectibles)
        .where(and(eq(soldCollectibles.playerId, playerId), eq(soldCollectibles.tankId, tankId)));
      await db.insert(containerDrops).values({
        playerId,
        containerId: "snow-globe",
        rewardType: "tank",
        rewardId: tankId,
        rewardName: tank.name,
        rewardAmount: 1,
        rarity: tank.rarity,
        isCompensation: false,
      });
      return { tank, isCompensation: false, compensationGold: 0, compensationCredits: 0 };
    };

    const persist = () =>
      db
        .update(players)
        .set({
          gold,
          credits,
          freeXp,
          eventLights: lights,
          snowGlobes: globes,
          globeCharms: charms,
          eventStage: stage,
        })
        .where(eq(players.id, playerId));

    // ---------------- Holiday chests ----------------
    if (body.action === "chest") {
      const kind = body.kind === "xp" ? "xp" : "gold";
      const qty = clamp(Number(body.quantity) || 1, 1, 10);
      const cfg = CHESTS[kind];
      const cost = cfg.price * qty;

      if (kind === "gold") {
        if (gold < cost) {
          return NextResponse.json(
            { error: `Недостаточно золота (нужно ${cost.toLocaleString("ru-RU")})` },
            { status: 400 }
          );
        }
        gold -= cost;
      } else {
        if (freeXp < cost) {
          return NextResponse.json(
            { error: `Недостаточно свободного опыта (нужно ${cost.toLocaleString("ru-RU")})` },
            { status: 400 }
          );
        }
        freeXp -= cost;
      }

      const result = { lights: 0, gold: 0, credits: 0, freeXp: 0, globes: 0 };
      const outcomes: OpenOutcome[] = [];
      const chestContainerId =
        kind === "gold" ? "holiday-chest-gold" : "holiday-chest-xp";

      for (let i = 0; i < qty; i++) {
        const l = randInt(cfg.lights[0], cfg.lights[1]);
        const g = round(randInt(cfg.gold[0], cfg.gold[1]), 5);
        const c = round(randInt(cfg.credits[0], cfg.credits[1]), 1000);
        const x = cfg.freeXp[1] > 0 ? round(randInt(cfg.freeXp[0], cfg.freeXp[1]), 100) : 0;
        const gotGlobe = Math.random() * 100 < cfg.globeChancePct;

        lights += l;
        gold += g;
        credits += c;
        freeXp += x;
        result.lights += l;
        result.gold += g;
        result.credits += c;
        result.freeXp += x;
        if (gotGlobe) {
          globes += 1;
          result.globes += 1;
        }

        outcomes.push({
          containerId: chestContainerId,
          containerName: cfg.name,
          headlineRarity: gotGlobe ? "collectible" : l >= 50 || g >= 1000 ? "epic" : "rare",
          tankDrop: null,
          cosmeticDrop: null,
          gold: g,
          credits: c,
          freeXp: x,
          bonusContainer: null,
          charmTriggered: gotGlobe
            ? "ДЖЕКПОТ КОРОБКИ: Внутри оказался Снежный шар!"
            : null,
          certificate: false,
          lights: l,
          snowGlobes: gotGlobe ? 1 : 0,
          animationKind: "giftbox",
        });
      }
      await persist();
      return NextResponse.json({
        state: await getFullPlayerState(playerId),
        result,
        outcomes,
        kind,
        qty,
      });
    }

    // ---------------- Stage rewards ----------------
    if (body.action === "claim") {
      const claimed: { n: number; labels: string[] }[] = [];
      const notes: string[] = [];
      for (;;) {
        const st = STAGES.find((x) => x.n === stage + 1);
        if (!st || lights < st.at) break;
        const r = st.reward;
        if (r.gold) gold += r.gold;
        if (r.credits) credits += r.credits;
        if (r.freeXp) freeXp += r.freeXp;
        if (r.globes) globes += r.globes;
        for (const c of r.containers ?? []) {
          await addContainerToInventory(playerId, c.id, c.qty);
        }
        if (r.cosmetic) {
          const fresh = await unlockCosmetic(playerId, r.cosmetic);
          if (!fresh) {
            const comp = COSMETICS_BY_ID[r.cosmetic]?.value ?? 1000;
            gold += comp;
            notes.push(`${COSMETICS_BY_ID[r.cosmetic]?.name ?? "Образ"} уже есть — компенсация ${comp.toLocaleString("ru-RU")} золота`);
          }
        }
        stage = st.n;
        claimed.push({ n: st.n, labels: rewardLabels(r) });
      }
      if (claimed.length === 0) {
        return NextResponse.json({ error: "Нет доступных наград этапов" }, { status: 400 });
      }
      await persist();
      return NextResponse.json({ state: await getFullPlayerState(playerId), claimed, notes });
    }

    // ---------------- Shake the Snow Globe ----------------
    if (body.action === "open") {
      const qty = Math.min(globes, clamp(Number(body.quantity) || 1, 1, 10));
      if (qty < 1) {
        return NextResponse.json({ error: "У вас нет Снежных шаров" }, { status: 400 });
      }

      const eventTank = TANKS_BY_ID[EVENT_TANK_ID];
      const outcomes: OpenOutcome[] = [];

      for (let i = 0; i < qty; i++) {
        globes -= 1;
        charms += 1;

        const goldBefore = gold;
        const creditsBefore = credits;
        let tankDrop: OpenOutcome["tankDrop"] = null;

        const roll = Math.random() * 100;
        if (roll < GLOBE_GOLD_PRIZE.chance) {
          gold += GLOBE_GOLD_PRIZE.amount;
          await db.insert(containerDrops).values({
            playerId,
            containerId: "snow-globe",
            rewardType: "gold",
            rewardId: "gold",
            rewardName: `${GLOBE_GOLD_PRIZE.amount.toLocaleString("ru-RU")} золота из Снежного шара`,
            rewardAmount: GLOBE_GOLD_PRIZE.amount,
            rarity: "epic",
            isCompensation: false,
          });
        } else {
          let r = Math.random() * GLOBE_TABLE.reduce((a, b) => a + b.chance, 0);
          let pick = GLOBE_TABLE[GLOBE_TABLE.length - 1].tankId;
          for (const row of GLOBE_TABLE) {
            r -= row.chance;
            if (r <= 0) {
              pick = row.tankId;
              break;
            }
          }
          tankDrop = await giveTank(pick);
        }

        outcomes.push({
          containerId: "snow-globe",
          containerName: "Снежный шар",
          headlineRarity: tankDrop
            ? tankDrop.tank.rarity === "collectible"
              ? "collectible"
              : "premium"
            : "epic",
          tankDrop,
          cosmeticDrop: null,
          gold: gold - goldBefore,
          credits: credits - creditsBefore,
          freeXp: 0,
          bonusContainer: null,
          charmTriggered: `Часть танка ${eventTank.name}: ${Math.min(charms, CHARMS_NEEDED)}/${CHARMS_NEEDED}`,
          certificate: false,
          animationKind: "snowglobe",
        });

        // 10 parts = the event tank, guaranteed
        if (charms >= CHARMS_NEEDED) {
          charms -= CHARMS_NEEDED;
          const g0 = gold;
          const c0 = credits;
          const td = await giveTank(EVENT_TANK_ID);
          outcomes.push({
            containerId: "snow-globe",
            containerName: `${EVENT_NAME}: главный приз`,
            headlineRarity: "collectible",
            tankDrop: td,
            cosmeticDrop: null,
            gold: gold - g0,
            credits: credits - c0,
            freeXp: 0,
            bonusContainer: null,
            charmTriggered: `Собраны все ${CHARMS_NEEDED} частей — главный приз ${eventTank.name} ваш!`,
            certificate: false,
            animationKind: "snowglobe",
          });
        }
      }

      await persist();
      return NextResponse.json({ state: await getFullPlayerState(playerId), outcomes });
    }

    return NextResponse.json({ error: "Неизвестное действие" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/event/snow-globe error:", error);
    return NextResponse.json({ error: "Ошибка ивента" }, { status: 500 });
  }
}
