import { get } from "@/lib/api";
import { cached } from "@/lib/cache";

/*
 * Líneas dúo contra dúo. La API marca estos dos endpoints como inestables ("Subject to Change"): si cambian
 * de forma, las funciones fallan y la página muestra "no disponible". Las consultas son caras, así que se
 * piden siempre agrupadas (sin separar por carril) y se guardan un día.
 */

const DAYS = 30;
/** Último punto de la curva: más allá quedan pocas partidas y no es fase de líneas. */
const CURVE_END_S = 2400;

function since(): number {
  const day = 86_400;
  return Math.floor(Date.now() / 1000 / day) * day - DAYS * day;
}

export type Duo = {
  heroIds: number[];
  /** Pareja rival; vacía cuando la fila agrupa a todos los rivales. */
  enemyIds: number[];
  matches: number;
  /** Victorias de la partida completa. */
  winRate: number;
  /** Almas de ventaja (negativo: desventaja) sobre el dúo rival en el minuto 15. */
  lead: number;
};

export type DuoQuery = {
  /** Uno o dos héroes propios (con uno solo, el dúo debe incluirlo); vacío = cualquiera. */
  allies: number[];
  /** Cero, uno o dos héroes rivales, con la misma regla. */
  enemies: number[];
  /** Una fila por cada pareja rival en lugar de agruparlas. */
  splitEnemies: boolean;
  minMatches: number;
};

function params(allies: number[], enemies: number[]): string {
  return (
    `game_mode=normal&min_unix_timestamp=${since()}` +
    (allies.length ? `&hero_ids=${allies.join(",")}` : "") +
    (enemies.length ? `&enemy_hero_ids=${enemies.join(",")}` : "")
  );
}

export const getDuos = cached("getLaneDuos", "days", async (q: DuoQuery): Promise<Duo[]> => {
  type Raw = { hero_ids: number[]; enemy_hero_ids: number[]; wins: number; matches_played: number; net_worth_diff: number };
  const group = q.splitEnemies ? "hero_ids,enemy_hero_ids" : "hero_ids";
  const raw = await get<Raw[]>(
    `/v1/analytics/lane-matchup-stats?${params(q.allies, q.enemies)}&group_by=${group}&min_matches=${q.minMatches}`,
  );
  return raw
    .filter((r) => r.matches_played > 0)
    .map((r) => ({
      heroIds: r.hero_ids,
      enemyIds: r.enemy_hero_ids ?? [],
      matches: r.matches_played,
      winRate: r.wins / r.matches_played,
      lead: r.net_worth_diff,
    }));
});

export type LanePoint = { time: number; lead: number; matches: number };

/** Evolución de la ventaja de almas de un dúo, contra todos o contra los rivales indicados. */
export const getLaneCurve = cached("getLaneCurve", "days", async (allies: number[], enemies: number[]): Promise<LanePoint[]> => {
  type Raw = { sample_times_s: number[]; sample_matches: number[]; net_worth_diff: number[] };
  const raw = await get<Raw[]>(
    `/v1/analytics/lane-soul-curve?${params(allies, enemies)}&group_by=hero_ids&min_matches=1&max_time_s=${CURVE_END_S}`,
  );
  const row = raw[0];
  if (!row) return [];
  return row.sample_times_s.map((time, i) => ({ time, lead: row.net_worth_diff[i], matches: row.sample_matches[i] }));
});
