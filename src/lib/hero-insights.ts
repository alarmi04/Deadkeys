import { get } from "@/lib/api";
import { cached } from "@/lib/cache";

/*
 * Analítica de la ficha de héroe: sinergias, orden de habilidades, parejas de objetos y ritmo de partida.
 * Las ventanas empiezan en un día redondo y los resultados se guardan un día: son consultas pesadas que
 * apenas cambian de una hora a otra.
 */

function daysAgo(days: number): number {
  const day = 86_400;
  return Math.floor(Date.now() / 1000 / day) * day - days * day;
}

/** Las consultas de un solo héroe usan 14 días: pesan la mitad que un mes y reflejan mejor el parche actual. */
const HERO_DAYS = 14;

/* ---------- Sinergias ---------- */

export type Synergy = {
  heroId: number;
  matches: number;
  winRate: number;
  /** Puntos (0–1) por encima de lo esperable según lo que gana cada héroe por separado. */
  lift: number;
};

/** Compañeros de cada héroe, del que más mejora el resultado al que menos (partidas normales, 30 días). */
const getSynergyTable = cached("getSynergyTable", "days", async (): Promise<Record<number, Synergy[]>> => {
  type Raw = { hero_id1: number; hero_id2: number; wins: number; matches_played: number };
  const raw = await get<Raw[]>(
    `/v1/analytics/hero-synergy-stats?game_mode=normal&same_lane_filter=false&min_unix_timestamp=${daysAgo(30)}`,
  );
  const totals = new Map<number, [wins: number, matches: number]>();
  for (const r of raw) {
    for (const id of [r.hero_id1, r.hero_id2]) {
      const [w, m] = totals.get(id) ?? [0, 0];
      totals.set(id, [w + r.wins, m + r.matches_played]);
    }
  }
  const base = (id: number) => {
    const [w, m] = totals.get(id)!;
    return w / m;
  };
  const out: Record<number, Synergy[]> = {};
  for (const r of raw) {
    // Con pocas partidas el porcentaje no significa nada: mismo mínimo que en los cruces entre héroes.
    if (r.matches_played < 1000) continue;
    const winRate = r.wins / r.matches_played;
    // Sin descontar lo que gana cada uno, los héroes fuertes saldrían como buena pareja de todo el mundo.
    const lift = winRate - (base(r.hero_id1) + base(r.hero_id2) - 0.5);
    const row = { matches: r.matches_played, winRate, lift };
    (out[r.hero_id1] ??= []).push({ ...row, heroId: r.hero_id2 });
    (out[r.hero_id2] ??= []).push({ ...row, heroId: r.hero_id1 });
  }
  for (const rows of Object.values(out)) rows.sort((a, b) => b.lift - a.lift);
  return out;
});

export async function getHeroSynergies(heroId: number, limit = 5): Promise<Synergy[]> {
  return ((await getSynergyTable())[heroId] ?? []).filter((s) => s.lift > 0).slice(0, limit);
}

/* ---------- Orden de habilidades ---------- */

export type AbilityOrder = {
  /** Id de la habilidad mejorada en cada paso: la primera aparición la desbloquea, las siguientes son niveles. */
  steps: number[];
  matches: number;
  winRate: number;
};

export type AbilityPlan = {
  /** Qué habilidad se sube al máximo primero: parte de los jugadores y victorias. */
  maxFirst: { abilityId: number; share: number; winRate: number }[];
  popular: AbilityOrder | null;
};

/** Por debajo de estos pasos el orden está a medias (partidas cortas) y no sirve de guía. */
const MIN_STEPS = 12;

export const getAbilityPlan = cached("getAbilityPlan", "days", async (heroId: number): Promise<AbilityPlan> => {
  type RawMax = { ability_id: number | null; wins: number; matches: number };
  type RawOrder = { abilities: number[]; wins: number; matches: number };
  const filter = `hero_id=${heroId}&game_mode=normal&min_unix_timestamp=${daysAgo(HERO_DAYS)}`;
  const [max, orders] = await Promise.all([
    get<RawMax[]>(`/v1/analytics/ability-max-first-stats?${filter}`),
    get<RawOrder[]>(`/v1/analytics/ability-order-stats?${filter}&min_matches=200`),
  ]);
  const players = max.reduce((a, r) => a + r.matches, 0);
  const full = orders.filter((o) => o.abilities.length >= MIN_STEPS);
  const toOrder = (o: RawOrder): AbilityOrder => ({ steps: o.abilities, matches: o.matches, winRate: o.wins / o.matches });
  const popular = [...full].sort((a, b) => b.matches - a.matches)[0];
  return {
    maxFirst: max
      .filter((r): r is RawMax & { ability_id: number } => r.ability_id !== null && r.matches > 0)
      .map((r) => ({ abilityId: r.ability_id, share: r.matches / players, winRate: r.wins / r.matches }))
      .sort((a, b) => b.share - a.share),
    popular: popular ? toOrder(popular) : null,
  };
});

/* ---------- Parejas de objetos ---------- */

export type ItemPair = { itemIds: [number, number]; share: number; winRate: number; matches: number };

/**
 * Las parejas de objetos con más victorias entre las habituales (al menos el 8 % de las partidas de la
 * pareja más repetida), sin que un mismo objeto acapare la lista.
 */
export const getItemPairs = cached("getItemPairs", "days", async (heroId: number): Promise<ItemPair[]> => {
  type Raw = { item_ids: number[]; wins: number; matches: number };
  const raw = await get<Raw[]>(
    `/v1/analytics/item-permutation-stats?hero_id=${heroId}&comb_size=2&game_mode=normal&min_unix_timestamp=${daysAgo(HERO_DAYS)}&min_matches=300`,
  );
  const top = raw.reduce((a, r) => Math.max(a, r.matches), 0);
  const used = new Map<number, number>();
  const out: ItemPair[] = [];
  for (const r of raw.filter((r) => r.matches >= top * 0.08).sort((a, b) => b.wins / b.matches - a.wins / a.matches)) {
    const [a, b] = r.item_ids;
    if ((used.get(a) ?? 0) >= 2 || (used.get(b) ?? 0) >= 2) continue;
    used.set(a, (used.get(a) ?? 0) + 1);
    used.set(b, (used.get(b) ?? 0) + 1);
    out.push({ itemIds: [a, b], share: r.matches / top, winRate: r.wins / r.matches, matches: r.matches });
    if (out.length === 8) break;
  }
  return out;
});

/* ---------- Ritmo de partida ---------- */

export const PACE_METRICS = ["souls", "kills", "assists", "deaths"] as const;
export type PaceMetric = (typeof PACE_METRICS)[number];

/** Acumulado medio de un héroe (o de todos) cuando la partida va por `at` % de su duración. */
export type PacePoint = { at: number } & Record<PaceMetric, number>;

const getCurve = cached("getCurve", "days", async (heroId: number | null): Promise<PacePoint[]> => {
  type Raw = { game_time: number; net_worth_avg: number; kills_avg: number; assists_avg: number; deaths_avg: number };
  const hero = heroId === null ? "" : `&hero_ids=${heroId}`;
  const raw = await get<Raw[]>(
    `/v1/analytics/player-performance-curve?game_mode=normal&min_unix_timestamp=${daysAgo(HERO_DAYS)}${hero}`,
  );
  return raw
    .map((r) => ({ at: r.game_time, souls: r.net_worth_avg, kills: r.kills_avg, assists: r.assists_avg, deaths: r.deaths_avg }))
    .sort((a, b) => a.at - b.at);
});

export type PaceRow = { at: number; hero: PacePoint; diff: Record<PaceMetric, number> };

/** El héroe frente a la media de todos, en cada tramo de la partida (`diff` en tanto por uno). */
export async function getHeroPace(heroId: number): Promise<PaceRow[]> {
  const [hero, all] = await Promise.all([getCurve(heroId), getCurve(null)]);
  const avg = new Map(all.map((p) => [p.at, p]));
  return hero.flatMap((p) => {
    const base = avg.get(p.at);
    // En el minuto cero apenas hay nada acumulado: las diferencias serían ruido.
    if (!base || p.at === 0) return [];
    const diff = Object.fromEntries(PACE_METRICS.map((m) => [m, base[m] ? p[m] / base[m] - 1 : 0])) as PaceRow["diff"];
    return [{ at: p.at, hero: p, diff }];
  });
}
