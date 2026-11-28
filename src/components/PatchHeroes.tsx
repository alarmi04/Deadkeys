import Link from "@/components/Link";
import { HeroIcon } from "@/components/HeroIcon";
import { PatchBrowser } from "@/components/PatchBrowser";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import type { Hero } from "@/lib/api";
import {
  heroAnchor,
  countChanges,
  verdict,
  type ChangeCounts,
  type HeroChange,
  type HeroChangeKind,
  type PatchHero,
  type Verdict,
} from "@/lib/patch-notes";

type T = Messages["patches"]["heroes"];

const ORDER: Verdict[] = ["buff", "nerf", "change", "fix"];

const TONE: Record<HeroChangeKind, string> = {
  buff: "text-win",
  nerf: "text-loss",
  change: "text-brass",
  fix: "text-ivory-dim",
};

/** Los textos de Valve están en inglés: se marca su idioma solo cuando la página no lo está. */
const sourceLang = (lang: Locale) => (lang === "en" ? undefined : "en");

type Entry = { hero: Hero | undefined; heroId: number; changes: HeroChange[]; counts: ChangeCounts; verdict: Verdict };

/** Una entrada cacheada antes de existir el campo puede no traer `heroes`. */
export function groupHeroes(list: PatchHero[] | undefined, heroes: Map<number, Hero>) {
  const entries: Entry[] = (list ?? []).map((h) => {
    const counts = countChanges(h.changes);
    return { hero: heroes.get(h.heroId), heroId: h.heroId, changes: h.changes, counts, verdict: verdict(counts) };
  });
  return ORDER.map((v) => ({
    verdict: v,
    entries: entries.filter((e) => e.verdict === v).sort((a, b) => (a.hero?.name ?? "").localeCompare(b.hero?.name ?? "")),
  })).filter((g) => g.entries.length > 0);
}

export const VERDICT_TONE = TONE;

export function Counts({ c, t }: { c: ChangeCounts; t: T }) {
  const kinds = (["buff", "nerf", "change", "fix"] as const).filter((k) => c[k] > 0);
  return (
    <span className="flex flex-wrap gap-x-2.5 text-[0.8rem] leading-tight">
      {kinds.map((k) => (
        <span key={k} className={TONE[k]}>{t.count[k](c[k])}</span>
      ))}
    </span>
  );
}

function Mark({ kind, t }: { kind: HeroChangeKind; t: T }) {
  return (
    <>
      <span aria-hidden="true" title={t.kind[kind]} className={`patch-mark ${TONE[kind]}`} />
      <span className="sr-only">{t.kind[kind]}: </span>
    </>
  );
}

/** Agrupa los cambios consecutivos de la misma habilidad bajo un solo encabezado. */
function byAbility(changes: HeroChange[]) {
  const out: { ability: string | null; items: HeroChange[] }[] = [];
  for (const ch of changes) {
    const last = out.at(-1);
    if (last && last.ability === ch.ability) last.items.push(ch);
    else out.push({ ability: ch.ability, items: [ch] });
  }
  return out;
}

/** Cambios de un héroe en un parche, bajo el nombre de cada habilidad. */
export function ChangeList({ changes, t, lang }: { changes: HeroChange[]; t: T; lang: Locale }) {
  return (
    <>
      {byAbility(changes).map((g, i) => (
        <div key={i} className="mt-3 first:mt-1">
          <p
            lang={g.ability && !(lang === "es" && g.items[0].abilityEs) ? sourceLang(lang) : undefined}
            className="text-xs uppercase tracking-[0.12em] text-brass"
          >
            {(lang === "es" ? g.items[0].abilityEs : undefined) ?? g.ability ?? t.general}
          </p>
          <ul className="mt-1.5 space-y-1.5">
            {g.items.map((ch, j) => (
              <li key={j} className="flex max-w-[75ch] gap-2.5 text-[0.92rem] leading-snug text-ivory-dim">
                <Mark kind={ch.kind} t={t} />
                {lang === "es" && ch.es ? <span>{ch.es}</span> : <span lang={sourceLang(lang)}>{ch.text}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

/** Contenido de la tarjeta de un héroe: quién es, qué balance tiene y todos sus cambios. */
function HeroEntry({ e, name, t, lang }: { e: Entry; name: string; t: T; lang: Locale }) {
  return (
    <article>
      <header className="flex flex-col items-center text-center">
        <span className="hero-card-portrait">
          <HeroIcon hero={e.hero && { ...e.hero, name: "" }} size={96} />
        </span>
        <h3 id={`${heroAnchor(e.heroId)}-nombre`} className="mt-4 font-display text-[clamp(1.8rem,1.4rem+1.6vw,2.4rem)] leading-tight tracking-[0.1em] text-brass">
          {name}
        </h3>
        <p className={`mt-1 text-sm font-semibold uppercase tracking-[0.14em] ${TONE[e.verdict]}`}>{t.kind[e.verdict]}</p>
        <div className="mt-1 flex justify-center">
          <Counts c={e.counts} t={t} />
        </div>
      </header>
      <div className="hero-card-rule" aria-hidden="true">
        <span />
      </div>
      <ChangeList changes={e.changes} t={t} lang={lang} />
      {e.hero && (
        <p className="mt-6 text-center">
          <Link
            href={`/heroes/${e.heroId}`}
            prefetch={false}
            className="inline-block border border-brass px-4 py-2 text-sm text-brass no-underline transition-colors hover:bg-brass hover:text-ox-deep"
          >
            {t.viewHero}
          </Link>
        </p>
      )}
    </article>
  );
}

/** Héroes de un parche: retratos agrupados por veredicto; cada uno abre su tarjeta de cambios. */
export function PatchHeroes({
  groups,
  names,
  t,
  lang,
}: {
  groups: ReturnType<typeof groupHeroes>;
  /** Nombres en el idioma de la página; si falta alguno, el original. */
  names: Record<number, string>;
  t: T;
  lang: Locale;
}) {
  return (
    <>
      <PatchBrowser
        labels={{ list: t.list, prev: t.prev, next: t.next, close: t.close }}
        groups={groups.map((g) => ({
          verdict: g.verdict,
          label: t.groups[g.verdict],
          heroes: g.entries
            .map((e) => ({ e, name: names[e.heroId] ?? e.hero?.name ?? `#${e.heroId}` }))
            .sort((a, b) => a.name.localeCompare(b.name, lang))
            .map(({ e, name }) => ({
              id: e.heroId,
              name,
              icon: <HeroIcon hero={e.hero && { ...e.hero, name: "" }} size={80} />,
              counts: <Counts c={e.counts} t={t} />,
              entry: <HeroEntry e={e} name={name} t={t} lang={lang} />,
            })),
        }))}
      />
      <p className="mt-10 max-w-[70ch] text-sm text-ivory-dim">{t.note}</p>
    </>
  );
}
