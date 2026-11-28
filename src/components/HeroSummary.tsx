import Image from "next/image";
import type { ReactNode } from "react";
import Link from "@/components/Link";
import { Verdict } from "@/components/Verdict";
import { getT } from "@/i18n/server";
import { getFormat } from "@/i18n/server-format";
import type { HeroStat, Item, Matchup, PopularItem } from "@/lib/api";
import type { AbilityPlan, Synergy } from "@/lib/hero-insights";
import { verdictOf } from "@/lib/verdict";

type HeroRef = { id: number; name: string; small: string };
type AbilityRef = { id: number; name: string; image: string };

/**
 * «En pocas palabras»: la ficha del héroe contada en frases para quien no lee porcentajes.
 * Cada frase sale de un dato real de la página; si falta el dato, la frase no aparece.
 */
export async function HeroSummary({
  stat,
  color,
  plan,
  abilities,
  early,
  itemById,
  synergies,
  weak,
  heroById,
}: {
  stat: HeroStat | undefined;
  color: string;
  plan: AbilityPlan | null;
  abilities: AbilityRef[];
  early: PopularItem[];
  itemById: Map<number, Item>;
  synergies: Synergy[] | null;
  weak: Matchup[] | undefined;
  heroById: Map<number, HeroRef>;
}) {
  const m = await getT();
  const t = m.heroes.detail.summary;
  const { pct } = await getFormat();
  const lines: { key: string; visual: ReactNode; text: readonly string[]; href?: string }[] = [];

  if (stat) {
    const v = verdictOf(stat.winRate);
    lines.push({
      key: "verdict",
      visual: (
        <span className="flex flex-col items-start gap-2">
          <span className="font-display text-[1.9rem] leading-none text-ivory">{pct(stat.winRate, 0)}</span>
          <Verdict level={v} labels={m.common.verdict} bare />
        </span>
      ),
      text: t.verdict(m.common.verdict[v].toLowerCase(), pct(stat.winRate), t.compare[v]),
    });

    // «1 de cada N»: se entiende mejor que un porcentaje y se puede dibujar.
    const n = Math.max(1, Math.round(1 / Math.max(stat.pickRate, 0.01)));
    lines.push({
      key: "pick",
      visual:
        n <= 12 ? (
          <span className="flex max-w-[4.75rem] flex-wrap gap-1.5" aria-hidden="true">
            {Array.from({ length: n }, (_, i) => (
              <span key={i} className={`size-2.5 rotate-45 ${i === 0 ? "bg-brass" : "border border-brass-dim"}`} />
            ))}
          </span>
        ) : (
          <span className="font-display text-[1.9rem] leading-none text-ivory">1/{n}</span>
        ),
      text: stat.pickRate >= 0.5 ? t.popularHalf : t.popular(n),
    });
  }

  const first = plan?.maxFirst.find((p) => abilities.some((a) => a.id === p.abilityId));
  const ability = first && abilities.find((a) => a.id === first.abilityId);
  if (ability) {
    lines.push({
      key: "ability",
      visual: (
        <span className="ability-dot !w-11" style={{ "--hero": color } as React.CSSProperties}>
          {ability.image && <Image src={ability.image} alt="" width={26} height={26} className="size-[60%] object-contain" />}
        </span>
      ),
      text: t.ability(ability.name),
    });
  }

  const firstItem = [...early].sort((a, b) => b.pickRate - a.pickRate).map((p) => itemById.get(p.itemId)).find((i) => i?.image);
  if (firstItem) {
    lines.push({
      key: "item",
      visual: (
        <span
          className="grid size-11 place-items-center border"
          style={{
            background: `color-mix(in srgb, var(--slot-${firstItem.slot ?? "weapon"}) 22%, var(--ox-deep))`,
            borderColor: `var(--slot-${firstItem.slot ?? "weapon"})`,
          }}
        >
          <Image src={firstItem.image} alt="" width={34} height={34} className="size-8 object-contain" />
        </span>
      ),
      text: t.item(firstItem.name),
    });
  }

  const ally = synergies?.[0] && heroById.get(synergies[0].heroId);
  if (ally) {
    lines.push({ key: "ally", visual: <Portrait hero={ally} ring="border-brass" />, text: t.ally(ally.name), href: `/heroes/${ally.id}` });
  }

  const enemy = weak?.[0] && heroById.get(weak[0].heroId);
  if (enemy) {
    lines.push({ key: "enemy", visual: <Portrait hero={enemy} ring="border-loss" />, text: t.enemy(enemy.name), href: `/heroes/${enemy.id}` });
  }

  if (lines.length === 0) return null;

  return (
    <section aria-labelledby="resumen" className="mt-10">
      <h2 id="resumen" className="hero-heading">{t.title}</h2>
      <ul className="mt-4 grid gap-px border border-brass-dim/70 bg-brass-dim/40 sm:grid-cols-2 lg:grid-cols-3">
        {lines.map((l) => {
          const body = (
            <>
              <span className="flex min-h-11 w-[4.75rem] flex-none items-center" aria-hidden="true">
                {l.visual}
              </span>
              <span className="text-[0.95rem] leading-snug text-ivory-dim">
                {l.text[0]}
                <strong className="font-semibold text-ivory">{l.text[1]}</strong>
                {l.text[2]}
              </span>
            </>
          );
          return (
            <li key={l.key} className="bg-ox">
              {l.href ? (
                <Link href={l.href} className="group flex h-full items-center gap-4 px-5 py-4 no-underline transition-colors hover:bg-wine/45">
                  {body}
                </Link>
              ) : (
                <div className="flex h-full items-center gap-4 px-5 py-4">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Portrait({ hero, ring }: { hero: HeroRef; ring: string }) {
  return (
    <span className={`relative block size-11 overflow-hidden rounded-full border-2 bg-ox-deep transition-transform group-hover:scale-110 ${ring}`}>
      {hero.small && <Image src={hero.small} alt="" fill sizes="44px" className="object-cover object-top" />}
    </span>
  );
}
