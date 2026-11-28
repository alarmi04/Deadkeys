import Image from "next/image";
import Link from "@/components/Link";
import { getT } from "@/i18n/server";
import { getFormat } from "@/i18n/server-format";
import type { Item } from "@/lib/api";
import { type AbilityOrder, type AbilityPlan, type ItemPair, type PaceRow, PACE_METRICS } from "@/lib/hero-insights";

type AbilityRef = { id: number; name: string; image: string };

/** Qué habilidad se sube primero y en qué orden se gastan los puntos. */
export async function AbilityPlanView({ plan, abilities, color }: { plan: AbilityPlan; abilities: AbilityRef[]; color: string }) {
  const t = (await getT()).heroes.detail.plan;
  const { pct } = await getFormat();
  const byId = new Map(abilities.map((a) => [a.id, a]));
  const maxFirst = plan.maxFirst.filter((m) => byId.has(m.abilityId));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-y-14" style={{ "--hero": color } as React.CSSProperties}>
      {maxFirst.length > 0 && (
        <section aria-labelledby="maximizar">
          <h2 id="maximizar" className="hero-heading">{t.maxFirst}</h2>
          <p className="mt-2 max-w-[64ch] text-sm text-ivory-dim">{t.maxFirstHint}</p>
          <ol className="keyboard mt-6 max-w-[52rem]">
            {maxFirst.map((m, i) => {
              const a = byId.get(m.abilityId)!;
              return (
                <li key={m.abilityId} className="keytag">
                  <span className="keytag-no" aria-hidden="true">{i + 1}</span>
                  <span className="keytag-art">
                    <AbilityDot ability={a} size="lg" />
                  </span>
                  <span className="keytag-body">
                    <span className="keytag-title">{a.name}</span>
                    <span className={`keytag-text ${m.winRate >= 0.5 ? "!text-win" : "!text-loss"}`}>{t.winsLine(pct(m.winRate))}</span>
                    <span className="keytag-foot">
                      <span className="plaque" data-tone={i === 0 ? undefined : "ghost"}>{t.shareTag(pct(m.share, 0))}</span>
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {plan.popular && <OrderGrid id="orden-usado" title={t.popular} order={plan.popular} abilities={abilities} />}
    </div>
  );
}

function AbilityDot({ ability, size }: { ability: AbilityRef; size?: "lg" }) {
  return (
    <span className={`ability-dot ${size === "lg" ? "!w-[4.5rem]" : ""}`}>
      {ability.image && (
        <Image src={ability.image} alt="" width={size === "lg" ? 44 : 22} height={size === "lg" ? 44 : 22} className="size-[60%] object-contain" />
      )}
    </span>
  );
}

/** Una fila por habilidad y una columna por paso: la casilla marcada dice qué se compra en ese momento. */
async function OrderGrid({ id, title, order, abilities }: { id: string; title: string; order: AbilityOrder; abilities: AbilityRef[] }) {
  const t = (await getT()).heroes.detail.plan;
  const { compact, pct } = await getFormat();
  // Cuántas veces se había tocado ya la habilidad en cada paso: 0 la desbloquea, 1–3 son sus mejoras.
  const levels = order.steps.map((ability, i) => order.steps.slice(0, i).filter((a) => a === ability).length);
  const byId = new Map(abilities.map((a) => [a.id, a]));
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="hero-heading">{title}</h2>
      <p className="mt-2 text-sm text-ivory-dim">{t.orderSample(pct(order.winRate), compact(order.matches))}</p>
      {/* Una planta por punto gastado: las iluminadas desbloquean una habilidad, el resto la mejoran. */}
      <ol className="floor-track mt-6">
        {order.steps.map((abilityId, i) => {
          const a = byId.get(abilityId);
          const unlock = levels[i] === 0;
          const what = unlock ? t.unlock : t.level(levels[i]);
          return (
            <li key={i} className="floor-stop" data-lit={unlock || undefined} title={a ? `${a.name} · ${what}` : what}>
              <span className="floor-no" aria-hidden="true">{i + 1}</span>
              {a ? <AbilityDot ability={a} /> : <span className="ability-dot" />}
              <span className="floor-caption">{unlock ? t.newShort : `+${levels[i]}`}</span>
              <span className="sr-only">{`${t.step(i + 1)}: ${a?.name ?? ""}, ${what}`}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-ivory-dim">
        <span className="flex items-center gap-2">
          <span className="grid size-5 place-items-center rounded-full bg-brass" aria-hidden="true" />
          {t.unlock}
        </span>
        <span className="flex items-center gap-2">
          <span className="grid size-5 place-items-center rounded-full border border-brass-dim" aria-hidden="true" />
          {t.levelLegend}
        </span>
      </p>
    </section>
  );
}

export async function ItemPairs({ pairs, itemById }: { pairs: ItemPair[]; itemById: Map<number, Item> }) {
  const t = (await getT()).heroes.detail.pairs;
  const { compact, pct } = await getFormat();
  const known = pairs.filter((p) => p.itemIds.every((id) => itemById.has(id)));
  if (known.length === 0) return null;
  return (
    <section aria-labelledby="parejas">
      <h2 id="parejas" className="hero-heading">{t.title}</h2>
      <p className="mt-2 max-w-[64ch] text-sm text-ivory-dim">{t.hint}</p>
      <ul className="mt-4 grid gap-x-12 md:grid-cols-2">
        {known.map((p) => (
          <li key={p.itemIds.join("-")} className="flex items-center gap-4 border-b border-brass-dim/40 py-3" title={t.sample(compact(p.matches))}>
            <ul className="grid min-w-0 flex-1 gap-1.5">
              {p.itemIds.map((id) => {
                const item = itemById.get(id)!;
                return (
                  <li key={id}>
                    <Link href={`/objetos/${id}`} className="flex items-center gap-3 text-sm font-semibold text-ivory no-underline hover:text-brass">
                      {item.image && <Image src={item.image} alt="" width={28} height={28} className="size-7 shrink-0 object-contain" />}
                      <span className="truncate">{item.name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <span className="shrink-0 text-right">
              <span className={`block text-lg font-semibold ${p.winRate >= 0.5 ? "text-win" : "text-loss"}`}>{pct(p.winRate)}</span>
              <span className="block text-xs text-ivory-dim">{t.share(pct(p.share, 0))}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Barras divergentes en una tabla: cada celda dice cuánto está el héroe por encima o por debajo de la
 * media en ese punto de la partida. Todas comparten escala, así que se pueden comparar entre columnas.
 */
export async function PaceTable({ rows, heroName }: { rows: PaceRow[]; heroName: string }) {
  const t = (await getT()).heroes.detail.pace;
  const { compact, num, pct } = await getFormat();
  if (rows.length === 0) return null;
  const max = Math.max(0.05, ...rows.flatMap((r) => PACE_METRICS.map((m) => Math.abs(r.diff[m]))));
  const signed = (d: number) => `${d > 0 ? "+" : d < 0 ? "−" : ""}${pct(Math.abs(d), 0)}`;
  return (
    <section aria-labelledby="ritmo">
      <h2 id="ritmo" className="hero-heading">{t.title}</h2>
      <p className="mt-2 max-w-[68ch] text-sm text-ivory-dim">{t.hint(heroName)}</p>
      <div className="relative mt-4 overflow-x-auto" tabIndex={0} role="region" aria-labelledby="ritmo">
        <table className="pace">
          <thead>
            <tr>
              <th scope="col">{t.moment}</th>
              {PACE_METRICS.map((m) => (
                <th key={m} scope="col">{t.metrics[m]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.at}>
                <th scope="row">{pct(r.at / 100, 0)}</th>
                {PACE_METRICS.map((m) => {
                  const d = r.diff[m];
                  const value = m === "souls" ? compact(Math.round(r.hero[m])) : num(r.hero[m], 1);
                  return (
                    <td key={m} title={t.cell(t.metrics[m], value)}>
                      <span className="pace-cell">
                        <span className="pace-track" aria-hidden="true">
                          <span
                            className="pace-bar"
                            data-side={d >= 0 ? "above" : "below"}
                            style={{ width: `${(Math.abs(d) / max) * 50}%` }}
                          />
                        </span>
                        <span className="pace-value">{signed(d)}</span>
                        <span className="sr-only">{t.cell(t.metrics[m], value)}</span>
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ivory-dim">
        <span className="flex items-center gap-2"><span className="pace-key" data-side="above" aria-hidden="true" />{t.above}</span>
        <span className="flex items-center gap-2"><span className="pace-key" data-side="below" aria-hidden="true" />{t.below}</span>
      </p>
    </section>
  );
}
