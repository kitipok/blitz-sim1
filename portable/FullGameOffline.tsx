import { useCallback, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import BotBattle3D, { type BattleModeId, type BattleResultPayload, type ServerBattleSummary } from "../src/components/BotBattle3D";
import { BATTLE_MAPS, type BattleMapId } from "../src/lib/battleMaps";
import {
  TANKS,
  TANKS_BY_ID,
  TIER_ROMAN,
  CLASS_META,
  NATION_META,
  RARITY_META,
  gunLimits,
} from "../src/data/tanks";

declare global {
  interface Window {
    __FULL_ART__: Record<string, string>;
  }
}

const art = (id: string): string => window.__FULL_ART__[id] ?? "";
const HISTORY_KEY = "blitz-full-offline-history-v1";
const TIERS = [10, 9, 8, 7, 6, 5, 1] as const;

function readHistory(): BattleResultPayload[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function FullGame() {
  const [selectedId, setSelectedId] = useState<string>("is-7");
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState<number | "all">("all");
  const [tankClass, setTankClass] = useState<string>("all");
  const [map, setMap] = useState<BattleMapId>("harbor");
  const [mode, setMode] = useState<BattleModeId>("5v5");
  const [inBattle, setInBattle] = useState(false);
  const [history, setHistory] = useState<BattleResultPayload[]>(readHistory);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TANKS.filter((t) => {
      if (tier !== "all" && t.tier !== tier) return false;
      if (tankClass !== "all" && t.tankClass !== tankClass) return false;
      if (
        q &&
        !`${t.name} ${NATION_META[t.nation].name}`.toLowerCase().includes(q)
      )
        return false;
      return true;
    }).sort((a, b) => b.tier - a.tier || a.name.localeCompare(b.name, "ru"));
  }, [query, tier, tankClass]);

  const tank = useMemo(
    () => ({ ...TANKS_BY_ID[selectedId], icon: art(selectedId) }),
    [selectedId]
  );
  const limits = gunLimits(TANKS_BY_ID[selectedId]);
  const rarity = RARITY_META[tank.rarity];
  const wins = history.filter((h) => h.victory).length;

  const finish = useCallback(
    async (r: BattleResultPayload): Promise<ServerBattleSummary> => {
      const next = [r, ...readHistory()].slice(0, 100);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      setHistory(next);
      return {
        victory: r.victory,
        damage: r.damage,
        blocked: r.blocked,
        kills: r.kills,
        creditsEarned: 0,
        xpEarned: 0,
        goldEarned: 0,
        mastery: 0,
        bonusCrateId: null,
      };
    },
    []
  );

  if (inBattle) {
    return (
      <BotBattle3D
        playerTank={tank}
        mapId={map}
        mode={mode}
        onComplete={finish}
        onExit={() => setInBattle(false)}
        practice
      />
    );
  }

  return (
    <main
      className="full-screen"
      style={{
        backgroundImage: `linear-gradient(90deg, rgba(10,14,18,0.94), rgba(13,18,23,0.86)), url(${art("__hangar")})`,
      }}
    >
      <div className="full-shell">
        <header className="full-top">
          <div>
            <div className="full-eyebrow">
              BLITZ SIM <i /> ПОЛНАЯ ОФЛАЙН-ВЕРСИЯ
            </div>
            <h1>Ангар — все {TANKS.length} машин</h1>
            <p>
              Боёв: {history.length} · Побед: {wins} · Прогресс хранится в этом
              браузере
            </p>
          </div>
          <div className="full-battlebox">
            <label>
              Карта
              <select
                value={map}
                onChange={(e) => setMap(e.target.value as BattleMapId)}
              >
                {BATTLE_MAPS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Бой
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as BattleModeId)}
              >
                {["3v3", "5v5", "7v7"].map((m) => (
                  <option key={m} value={m}>
                    {m.replace("v", " × ")}
                  </option>
                ))}
              </select>
            </label>
            <button className="full-go" onClick={() => setInBattle(true)}>
              В БОЙ →
            </button>
          </div>
        </header>

        <section className="full-main">
          <div className="full-list">
            <div className="full-filters">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск танка или нации…"
              />
              <div className="full-filter-row">
                <select
                  value={String(tier)}
                  onChange={(e) =>
                    setTier(
                      e.target.value === "all" ? "all" : Number(e.target.value)
                    )
                  }
                >
                  <option value="all">Все уровни</option>
                  {TIERS.map((t) => (
                    <option key={t} value={t}>
                      {TIER_ROMAN[t]} уровень
                    </option>
                  ))}
                </select>
                <select
                  value={tankClass}
                  onChange={(e) => setTankClass(e.target.value)}
                >
                  <option value="all">Все классы</option>
                  <option value="HT">ТТ — тяжёлые</option>
                  <option value="MT">СТ — средние</option>
                  <option value="LT">ЛТ — лёгкие</option>
                  <option value="TD">ПТ-САУ</option>
                </select>
              </div>
              <div className="full-count">
                Показано: {filtered.length} из {TANKS.length}
              </div>
            </div>
            <div className="full-grid">
              {filtered.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedId(t.id)}
                  className={t.id === selectedId ? "tank-card selected" : "tank-card"}
                >
                  <span className="tank-tier">{TIER_ROMAN[t.tier]}</span>
                  <img src={art(t.id)} alt="" loading="lazy" />
                  <b>{t.name}</b>
                  <small>
                    {CLASS_META[t.tankClass].short} · {NATION_META[t.nation].name}
                  </small>
                </button>
              ))}
              {filtered.length === 0 && (
                <div className="full-empty">Ничего не найдено — измените фильтры.</div>
              )}
            </div>
          </div>

          <aside className="full-detail">
            <img className="full-hero" src={art(selectedId)} alt={tank.name} />
            <h2>
              {TIER_ROMAN[tank.tier]} {tank.name}
            </h2>
            <div className="full-tags">
              <span style={{ color: rarity.color }}>{rarity.label}</span>
              <span>
                {CLASS_META[tank.tankClass].label} · {NATION_META[tank.nation].name}
              </span>
            </div>
            <p className="full-desc">{tank.description}</p>
            <div className="full-stats">
              <div>
                Прочность <b>{tank.stats.hp} HP</b>
              </div>
              <div>
                Урон{" "}
                <b>
                  {tank.stats.alpha}
                  {tank.stats.clipSize ? ` × ${tank.stats.clipSize}` : ""}
                </b>
              </div>
              <div>
                Пробитие <b>{tank.stats.penetration} мм</b>
              </div>
              <div>
                Броня лоб / борт{" "}
                <b>
                  {tank.stats.armorFront} / {tank.stats.armorSide} мм
                </b>
              </div>
              <div>
                Скорость <b>{tank.stats.speedKmh} км/ч</b>
              </div>
              <div>
                УВН{" "}
                <b>
                  −{limits.down}° / +{limits.up}°
                </b>
              </div>
            </div>
            <button className="full-go full-go-big" onClick={() => setInBattle(true)}>
              В БОЙ на {tank.name} →
            </button>
            <div className="full-history">
              <h3>Последние бои</h3>
              {history.length === 0 && <p>Пока пусто — сыграйте первый бой.</p>}
              {history.slice(0, 8).map((h, i) => (
                <div key={i} className="full-history-row">
                  <span className={h.victory ? "win" : "loss"}>
                    {h.victory ? "Победа" : "Поражение"}
                  </span>
                  <span>
                    {TANKS_BY_ID[h.tankId]?.name ?? h.tankId} · урон {h.damage} ·
                    фраги {h.kills}
                  </span>
                </div>
              ))}
            </div>
          </aside>
        </section>

        <footer className="full-foot">
          WASD — движение · Мышь — наведение · ЛКМ — выстрел · Shift — прицел ·
          Полная игра требует сервер, а здесь — весь ангар и бои офлайн.
        </footer>
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<FullGame />);
