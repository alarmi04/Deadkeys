import { type VerdictLevel, verdictOf } from "@/lib/verdict";

/**
 * Lectura en palabras de un % de victorias («Fuerte», «Flojo»…), para quien no sabe si un 52 % es mucho.
 * Sin hooks: sirve en componentes de servidor y de cliente; el texto llega ya traducido en `labels`.
 */
export function Verdict({
  winRate,
  level,
  labels,
  bare = false,
  className = "",
}: {
  winRate?: number;
  level?: VerdictLevel;
  labels: Record<VerdictLevel, string>;
  /** Solo los rombos, cuando el texto de al lado ya dice el veredicto. */
  bare?: boolean;
  className?: string;
}) {
  const v = level ?? verdictOf(winRate ?? 0.5);
  return (
    <span className={`verdict ${className}`} data-level={v}>
      <span className="verdict-pips" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} data-on={i <= PIPS[v] || undefined} />
        ))}
      </span>
      {bare ? <span className="sr-only">{labels[v]}</span> : labels[v]}
    </span>
  );
}

/** Cuántas de las cuatro marcas se encienden: una barra que se lee sin saber leer porcentajes. */
const PIPS: Record<VerdictLevel, number> = { weak: 0, even: 1, strong: 2, top: 3 };
