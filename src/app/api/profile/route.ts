import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players, playerTanks } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getFullPlayerState, getOrCreatePlayerId } from "@/lib/player";
import { COSMETICS_BY_ID } from "@/data/cosmetics";
import { addContainerToInventory } from "@/lib/openContainer";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const playerId = await getOrCreatePlayerId();
    const state = await getFullPlayerState(playerId);
    const res = NextResponse.json(state);
    res.cookies.set("wot_blitz_player_id", String(playerId), {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    return res;
  } catch (error) {
    console.error("GET /api/profile error:", error);
    return NextResponse.json(
      { error: "Не удалось загрузить профиль командира" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const playerId = await getOrCreatePlayerId();
    const body = await req.json();

    if (body.action === "select_tank" && typeof body.tankId === "string") {
      const owned = await db
        .select()
        .from(playerTanks)
        .where(
          and(
            eq(playerTanks.playerId, playerId),
            eq(playerTanks.tankId, body.tankId)
          )
        )
        .limit(1);

      if (owned.length === 0) {
        return NextResponse.json(
          { error: "Этот танк отсутствует в вашем Ангаре" },
          { status: 400 }
        );
      }

      await db
        .update(players)
        .set({ selectedTankId: body.tankId })
        .where(eq(players.id, playerId));
    } else if (body.action === "rename" && typeof body.nickname === "string") {
      const clean = body.nickname.trim().slice(0, 24);
      if (clean.length >= 2) {
        await db
          .update(players)
          .set({ nickname: clean })
          .where(eq(players.id, playerId));
      }
    } else if (
      (body.action === "set_hangar_bg" ||
        body.action === "set_profile_bg" ||
        body.action === "set_avatar") &&
      typeof body.value === "string"
    ) {
      const wantedKind =
        body.action === "set_hangar_bg"
          ? "hangar"
          : body.action === "set_profile_bg"
            ? "profile"
            : "avatar";
      const cosmetic = COSMETICS_BY_ID[body.value];
      if (!cosmetic || cosmetic.kind !== wantedKind) {
        return NextResponse.json({ error: "Такой предмет не найден" }, { status: 404 });
      }

      const state = await getFullPlayerState(playerId);
      if (!state.unlockedCosmetics.includes(cosmetic.id)) {
        return NextResponse.json(
          {
            error: "Этот образ ещё не открыт — достаньте его из контейнера «Игровые фоны и аватары»",
            locked: true,
          },
          { status: 403 }
        );
      }

      const field =
        wantedKind === "hangar" ? "hangarBg" : wantedKind === "profile" ? "profileBg" : "avatar";
      await db
        .update(players)
        .set({ [field]: cosmetic.id })
        .where(eq(players.id, playerId));
    } else if (body.action === "supply_drop") {
      const [current] = await db
        .select()
        .from(players)
        .where(eq(players.id, playerId))
        .limit(1);

      if (current) {
        await db
          .update(players)
          .set({
            gold: current.gold + 3000,
            credits: current.credits + 500000,
            freeXp: current.freeXp + 5000,
          })
          .where(eq(players.id, playerId));
        await addContainerToInventory(playerId, "collect-em-all", 1);
      }
    }

    const state = await getFullPlayerState(playerId);
    return NextResponse.json(state);
  } catch (error) {
    console.error("PATCH /api/profile error:", error);
    return NextResponse.json(
      { error: "Ошибка обновления профиля" },
      { status: 500 }
    );
  }
}
