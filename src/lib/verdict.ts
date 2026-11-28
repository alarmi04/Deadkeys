/**
 * Cortes por % de victorias que usan la tier list y las etiquetas en palabras («Fuerte», «Flojo»…).
 * Cada fila empieza en su mínimo; la última recoge todo lo que queda por debajo.
 */
export const TIERS = [
  { label: "S", min: 0.54 },
  { label: "A", min: 0.52 },
  { label: "B", min: 0.5 },
  { label: "C", min: 0.48 },
  { label: "D", min: 0 },
] as const;

export type VerdictLevel = "top" | "strong" | "even" | "weak";

/** S → muy fuerte, A → fuerte, B y C → equilibrado, D → flojo. */
export function verdictOf(winRate: number): VerdictLevel {
  if (winRate >= TIERS[0].min) return "top";
  if (winRate >= TIERS[1].min) return "strong";
  if (winRate >= TIERS[3].min) return "even";
  return "weak";
}

/** Veredicto de cada fila de la tier list, en el mismo orden que TIERS. */
export const TIER_VERDICT: VerdictLevel[] = ["top", "strong", "even", "even", "weak"];
