import { cached } from "@/lib/cache";
import { badgeRange, get, weekAgo } from "@/lib/api";

/** Aparición de algo del mapa, en segundos de partida; null si la API no publica el dato. */
export type Spawn = { first: number | null; every: number | null };
export type Camp = Spawn & { souls: number | null };
export type Drop = { chance: number | null; souls: number | null; perMin: number | null };

/** Reglas del juego que afectan al plan de partida, sacadas de los archivos del juego que publica la API. */
export type GameRules = {
  startingSouls: number | null;
  /** Lo que sube la recompensa de los neutrales por minuto de partida, en %. */
  campGrowthPct: number | null;
  camps: { weak: Camp; medium: Camp; strong: Camp; sinners: Camp };
  breakables: Spawn & Drop;
  toughCrates: Drop;
  /** Probabilidad de que una caja de mejora suelte una mejora permanente, y minutos en que sube de nivel. */
  powerups: { chance: number | null; levels: number[] };
  bridgeBuff: Spawn;
  midBoss: { first: number | null; every: number | null; souls: number | null; perMin: number | null };
  objectives: { guardian: number | null; walker: number | null; baseGuardians: number | null; shrines: number | null };
  heroKill: { min: number | null; max: number | null; firstBlood: number | null };
  rejuv: { duration: number | null; trooperHealth: number[]; respawn: number[] };
  /** Arte del juego que publica la API; null si no está. */
  art: {
    weak: string | null;
    medium: string | null;
    strong: string | null;
    urn: string | null;
    midBoss: string | null;
    rift: string | null;
    souls: string | null;
    buffs: string[];
  };
};

/**
 * Lo que la API no publica (las convars float llegan vacías), sacado de deadlock.wiki el 2026-11-28:
 * páginas Soul Urn, Unstable Rift, Crate y Midboss. Revisar tras cada parche grande.
 */
export const WIKI = {
  url: "https://deadlock.wiki/",
  /** Urna de almas: primera a los 10:00 en la línea amarilla, luego cada 5:00 alternando lado. */
  urn: { first: 600, every: 300, souls: 250, perMin: 70, buffs: 4 },
  /** Grieta inestable: hacia el 11:00 (±1 min) y luego cada ~7:00; su recompensa escala desde el 13:00. */
  rift: { first: 660, every: 420, souls: 1482, perMin: 222 },
  /** Cajas y contenedores de la sala sobre el foso del Mid Boss. */
  midCrates: { first: 600, every: 180 },
  /** Reaparición del Mid Boss tras su 1.ª, 2.ª y 3.ª muerte en adelante. */
  midBossRespawns: [420, 360, 300],
  /** Mejoras permanentes por jugador del equipo que mata al Mid Boss. */
  midBossBuffs: 2,
} as const;

type RawMisc = {
  class_name: string;
  initial_spawn_time?: number;
  respawn_time?: number;
  spawn_interval?: number;
  initial_spawn_delay_in_seconds?: number;
  spawn_interval_in_seconds?: number;
  powerup_drop_chance?: number;
  gold_amount?: number;
  gold_per_minute_amount?: number;
}[];
type RawNpc = {
  class_name: string;
  gold_reward?: number;
  gold_reward_bonus_percent_per_minute?: number;
  image?: string;
  image_webp?: string;
}[];
type RawIcons = Record<string, unknown> & { minimap?: Record<string, string> };
type RawGeneric = {
  objective_params?: Record<string, number>;
  rejuv_params?: { rejuvinator_buff_duration?: number; trooper_health_mult?: number[]; player_respawn_mult?: number[] };
  breakable_powerup_loot_params?: { pickups_by_match_time_mins?: Record<string, unknown> };
};

/** Solo números positivos: la API usa -1 o 0 para "no aplica". */
const pos = (n: unknown): number | null => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null);

/** Valor por defecto de una convar entera; null si la API no lo da (los float vienen vacíos). */
async function convar(name: string): Promise<number | null> {
  const raw = await get<{ default?: unknown }>(`/v1/assets/convars/${name}`).catch(() => null);
  return pos(raw?.default);
}

export const getGameRules = cached("getPlanRules", "days", async (): Promise<GameRules> => {
  const [misc, npc, generic, icons, midSouls, midPerMin, starting, killMin, killMax, firstBlood] = await Promise.all([
    get<RawMisc>("/v1/assets/misc-entities"),
    get<RawNpc>("/v1/assets/npc-units").catch(() => [] as RawNpc),
    get<RawGeneric>("/v1/assets/generic-data").catch(() => ({}) as RawGeneric),
    get<RawIcons>("/v1/assets/icons").catch(() => ({}) as RawIcons),
    convar("citadel_super_neutral_gold_reward"),
    convar("citadel_super_neutral_gold_reward_bonus_per_minute"),
    convar("citadel_player_starting_gold"),
    convar("citadel_player_gold_reward_min"),
    convar("citadel_player_gold_reward_max"),
    convar("citadel_player_gold_reward_first_kill_bonus"),
  ]);
  const m = (cls: string) => misc.find((e) => e.class_name === cls);
  const n = (cls: string) => npc.find((e) => e.class_name === cls);

  const camp = (spawner: string, unit: string): Camp => {
    const s = m(spawner);
    return { first: pos(s?.initial_spawn_delay_in_seconds), every: pos(s?.spawn_interval_in_seconds), souls: pos(n(unit)?.gold_reward) };
  };
  const drop = (prop: string, pickup: string): Drop => ({
    chance: pos(m(prop)?.powerup_drop_chance),
    souls: pos(m(pickup)?.gold_amount),
    perMin: pos(m(pickup)?.gold_per_minute_amount),
  });

  const npcArt = (cls: string) => n(cls)?.image_webp ?? n(cls)?.image ?? null;
  const mm = icons.minimap ?? {};
  const icon = (v: unknown) => (typeof v === "string" && v.startsWith("https://") ? v : null);
  const midSpawn = m("neutral_camp_midboss")?.initial_spawn_delay_in_seconds;

  const crate = m("citadel_breakable_prop_wooden_crate");
  const bridge = m("citadel_item_powerup_spawner");
  const obj = generic.objective_params ?? {};
  const rejuv = generic.rejuv_params ?? {};
  const levels = Object.keys(generic.breakable_powerup_loot_params?.pickups_by_match_time_mins ?? {})
    .map(Number)
    .filter((x) => Number.isFinite(x))
    .sort((a, b) => a - b);

  return {
    startingSouls: starting,
    campGrowthPct: pos(n("neutral_trooper_strong")?.gold_reward_bonus_percent_per_minute),
    camps: {
      weak: camp("neutral_camp_weak", "neutral_trooper_weak"),
      medium: camp("neutral_camp_medium", "neutral_trooper_normal"),
      strong: camp("neutral_camp_strong", "neutral_trooper_strong"),
      sinners: camp("neutral_camp_vaults", "neutral_sinners_sacrifice"),
    },
    breakables: {
      first: pos(crate?.initial_spawn_time),
      every: pos(crate?.respawn_time),
      ...drop("citadel_breakable_prop_wooden_crate", "small_gold_pickup"),
    },
    toughCrates: drop("citadel_breakable_prop_tough_crate", "big_gold_pickup"),
    powerups: { chance: pos(m("citadel_breakable_prop_drop_powerups")?.powerup_drop_chance), levels },
    bridgeBuff: { first: pos(bridge?.initial_spawn_time), every: pos(bridge?.spawn_interval) },
    midBoss: {
      // 0 = ya está al empezar la partida.
      first: typeof midSpawn === "number" && midSpawn >= 0 ? midSpawn : null,
      every: pos(m("neutral_camp_midboss")?.spawn_interval_in_seconds),
      souls: midSouls,
      perMin: midPerMin,
    },
    objectives: {
      guardian: pos(obj.tier1_gold_kill),
      walker: pos(obj.tier2_gold_kill),
      baseGuardians: pos(obj.base_guardians_gold_kill),
      shrines: pos(obj.shrines_gold_kill),
    },
    heroKill: { min: killMin, max: killMax, firstBlood },
    rejuv: {
      duration: pos(rejuv.rejuvinator_buff_duration),
      trooperHealth: (rejuv.trooper_health_mult ?? []).filter((x) => pos(x) !== null),
      respawn: (rejuv.player_respawn_mult ?? []).filter((x) => pos(x) !== null),
    },
    art: {
      weak: npcArt("neutral_drain_creature_weak"),
      medium: npcArt("neutral_drain_creature_normal"),
      strong: npcArt("neutral_drain_creature_strong"),
      urn: icon(mm["soul_jar_marker_psd.png"]),
      midBoss: icon(icons["super_neutral_marker.png"]),
      rift: icon(mm["minimap_icon_koth.png"]),
      souls: icon(mm["powerup_souls.png"]),
      buffs: ["powerup_weapon.svg", "powerup_health.svg", "powerup_magic.svg", "powerup_movement.svg"]
        .map((k) => icon(mm[k]))
        .filter((v): v is string => v !== null),
    },
  };
});

export type SoulSource = "lane" | "players" | "neutrals" | "breakables" | "bosses" | "assists" | "treasure" | "teamBonus" | "items";

/** Medias de partidas normales reales de los últimos 7 días (tiempos en segundos, almas por jugador). */
export type MatchAverages = {
  matches: number;
  since: number;
  duration: number | null;
  firstObjective: number | null;
  firstMidBoss: number | null;
  midBossRate: number | null;
  firstPowerup: number | null;
  powerups: number | null;
  sources: { key: SoulSource; souls: number }[];
};

export const getMatchAverages = cached("getMatchAverages", "hours", async (tier: number | null): Promise<MatchAverages> => {
  const since = weekAgo();
  const rows = await get<Record<string, number>[]>(
    `/v1/analytics/game-stats?game_mode=normal&min_unix_timestamp=${since}${badgeRange(tier)}`,
  );
  const r = rows[0] ?? {};
  const v = (k: string) => (typeof r[k] === "number" && Number.isFinite(r[k]) ? r[k] : 0);
  const sources: { key: SoulSource; souls: number }[] = [
    { key: "lane", souls: v("avg_gold_lane_creep") },
    { key: "players", souls: v("avg_gold_player") },
    { key: "neutrals", souls: v("avg_gold_neutral_creep") },
    { key: "breakables", souls: v("avg_gold_breakable") },
    { key: "bosses", souls: v("avg_gold_boss") },
    { key: "assists", souls: v("avg_gold_assists") },
    { key: "treasure", souls: v("avg_gold_treasure") },
    { key: "teamBonus", souls: v("avg_gold_team_bonus") },
    {
      key: "items",
      souls:
        v("avg_gold_item_trophy_collector") + v("avg_gold_item_cultist_sacrifice") + v("avg_gold_item_goose_egg") + v("avg_gold_ability_assassinate"),
    },
  ];
  return {
    matches: v("total_matches"),
    since,
    duration: pos(r.avg_duration_s),
    firstObjective: pos(r.avg_first_objective_destroyed_time_s),
    firstMidBoss: pos(r.avg_first_mid_boss_time_s),
    midBossRate: pos(r.mid_boss_kill_rate),
    firstPowerup: pos(r.avg_first_permanent_buff_time_s),
    powerups: pos(r.avg_permanent_buffs),
    sources: sources.filter((s) => s.souls >= 1).sort((a, b) => b.souls - a.souls),
  };
});
