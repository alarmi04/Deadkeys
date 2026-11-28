import { LoadingState } from "@/components/Spinner";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AbilityList } from "@/components/AbilityList";
import { Dial } from "@/components/Dial";
import { HeroBuilds } from "@/components/HeroBuilds";
import { AbilityPlanView, ItemPairs, PaceTable } from "@/components/HeroInsights";
import { HeroPatchChanges } from "@/components/HeroPatchChanges";
import { HeroSummary } from "@/components/HeroSummary";
import { Term } from "@/components/Term";
import { Verdict } from "@/components/Verdict";
import { type HeroTab, HeroTabs } from "@/components/HeroTabs";
import { Unavailable } from "@/components/Unavailable";
import {
  type Item,
  type PopularItem,
  getAbilityTips,
  type Matchup,
  getHeroDetail,
  getHeroMatchups,
  getHeroStats,
  getHeroes,
  getItems,
  getHeroPatches,
  safe,
} from "@/lib/api";
import { type Synergy, getAbilityPlan, getHeroPace, getHeroSynergies, getItemPairs } from "@/lib/hero-insights";
import { JsonLd } from "@/components/JsonLd";
import { isLocale, localePath } from "@/i18n/config";
import { getMessages, getT } from "@/i18n/server";
import { getFormat } from "@/i18n/server-format";
import { pageMeta } from "@/lib/seo";
import { absoluteUrl, breadcrumbLd, clip } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/heroes/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLocale(lang)) return {};
  const t = getMessages(lang).heroes.detail;
  const heroId = Number(id);
  if (!Number.isInteger(heroId) || heroId <= 0) return { title: t.notFound, robots: { index: false } };
  const [detail, heroes] = await Promise.all([safe(getHeroDetail(heroId, lang)), safe(getHeroes())]);
  const hero = heroes?.find((h) => h.id === heroId);
  // Un fallo puntual de la API no debe sacar la ficha del índice: solo se marca noindex si el héroe no existe.
  if (!detail) return { title: hero ? hero.name : t.fallbackTitle, robots: heroes && !hero ? { index: false } : undefined };
  const intro = [detail.role, detail.playstyle].filter(Boolean).join(". ");
  return pageMeta({
    lang,
    path: `/heroes/${heroId}`,
    title: t.title(detail.name),
    description: clip(t.desc(detail.name, intro)),
    images: hero?.card ? [{ url: hero.card, alt: detail.name }] : undefined,
  });
}

export default async function HeroPage({ params, searchParams }: PageProps<"/[lang]/heroes/[id]">) {
  const m = await getT();
  const t = m.heroes.detail;
  // El 404 se decide antes del Suspense: dentro, la respuesta ya habría salido con un 200.
  const heroId = Number((await params).id);
  if (!Number.isInteger(heroId) || heroId <= 0) notFound();
  const heroes = await safe(getHeroes());
  if (heroes && !heroes.some((h) => h.id === heroId) && !(await safe(getHeroDetail(heroId, m.lang)))) notFound();
  return (
    <main className="mx-auto max-w-[1320px] px-4 pb-8 sm:px-8">
      <Suspense fallback={<LoadingState label={t.loading} className="mt-10" />}>
        <HeroView params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** Se renderiza en cada visita (sin `generateStaticParams`); todos sus datos salen de la caché. */
async function HeroView({
  params,
  searchParams,
}: {
  params: PageProps<"/[lang]/heroes/[id]">["params"];
  // Filtros de builds: solo los lee HeroBuilds, dentro de su propio Suspense, para no retrasar la ficha.
  searchParams: PageProps<"/[lang]/heroes/[id]">["searchParams"];
}) {
  const m = await getT();
  const t = m.heroes.detail;
  const { compact, num, pct } = await getFormat();
  const { id } = await params;
  const heroId = Number(id);
  if (!Number.isInteger(heroId) || heroId <= 0) notFound();

  const [detail, heroStats, heroes, items, tips, matchups, synergies, plan, pairs, pace, patches] = await Promise.all([
    safe(getHeroDetail(heroId, m.lang)),
    safe(getHeroStats()),
    safe(getHeroes()),
    safe(getItems(m.lang)),
    safe(getAbilityTips(m.lang)),
    safe(getHeroMatchups(heroId)),
    safe(getHeroSynergies(heroId)),
    safe(getAbilityPlan(heroId)),
    safe(getItemPairs(heroId)),
    safe(getHeroPace(heroId)),
    safe(getHeroPatches(heroId)),
  ]);
  if (detail === null && heroes && !heroes.some((h) => h.id === heroId)) notFound();
  if (!detail) {
    return (
      <div className="mt-10">
        <Unavailable what={t.what} />
      </div>
    );
  }

  const g = m.common.glossary;
  const hero = heroes?.find((h) => h.id === heroId);
  const stat =heroStats?.stats.find((s) => s.heroId === heroId);
  const rank = stat && heroStats ? heroStats.stats.findIndex((s) => s.heroId === heroId) + 1 : null;
  const itemById = new Map((items ?? []).map((i) => [i.id, i]));
  const abilities = detail.abilityClasses
    .map((c) => items?.find((i) => i.className === c))
    .filter((i): i is Item => !!i);
  const accent = detail.color ?? "var(--brass)";
  const heroById = new Map((heroes ?? []).map((h) => [h.id, h]));
  const abilityList = abilities.map((a) => ({ id: a.id, name: tips?.[a.className]?.name ?? a.name, image: a.image, tip: tips?.[a.className] ?? null }));
  const baseStats = detail.stats.filter((s) => t.statLabels[s.key]);
  const lore = detail.lore
    .split(/<br\s*\/?>/i)
    .map((p) => p.trim())
    .filter(Boolean);

  const tabs: HeroTab[] = [
    {
      id: "habilidades",
      label: t.tabs.abilities,
      content: (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-y-14">
          {abilityList.length > 0 && <AbilityList named color={accent} abilities={abilityList} />}
          {plan ? <AbilityPlanView plan={plan} abilities={abilityList} color={accent} /> : <Unavailable what={t.plan.what} />}
        </div>
      ),
    },
    {
      id: "builds",
      label: t.tabs.builds,
      content: (
        <section aria-labelledby="builds-titulo">
          <h2 id="builds-titulo" className="hero-heading">{t.builds}</h2>
          <p className="mt-2 max-w-[64ch] text-sm text-ivory-dim">{t.buildsIntro(detail.name)}</p>
          <Suspense fallback={<LoadingState label={m.builds.loading} className="mt-6" />}>
            <HeroBuilds hero={{ id: heroId, name: detail.name, small: hero?.small ?? "" }} items={items} searchParams={searchParams} />
          </Suspense>
        </section>
      ),
    },
    {
      id: "objetos",
      label: t.tabs.items,
      content: (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-y-14">
          <section aria-labelledby="usados">
            <h2 id="usados" className="hero-heading">{t.items}</h2>
            <p className="mt-2 text-sm text-ivory-dim">{t.itemsHint}</p>
            <div className="mt-6 grid gap-y-10">
              <Phase title={t.early} list={detail.popular.early} itemById={itemById} />
              <Phase title={t.mid} list={detail.popular.mid} itemById={itemById} />
              <Phase title={t.late} list={detail.popular.late} itemById={itemById} />
            </div>
          </section>
          {pairs ? <ItemPairs pairs={pairs} itemById={itemById} /> : <Unavailable what={t.pairs.what} />}
        </div>
      ),
    },
    {
      id: "rendimiento",
      label: t.tabs.pace,
      content: (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-y-14">
          {pace ? <PaceTable rows={pace} heroName={detail.name} /> : <Unavailable what={t.pace.what} />}
          {baseStats.length > 0 && (
            <section aria-labelledby="base">
              <h2 id="base" className="hero-heading">{t.baseStats}</h2>
              <dl className="mt-4 grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
                {baseStats.map((s) => (
                  <div key={s.key} className="flex justify-between gap-4 border-b border-brass-dim/40 py-2.5">
                    <dt className="text-ivory-dim">{t.statLabels[s.key]}</dt>
                    <dd className="font-semibold">{num(s.value, Number.isInteger(s.value) ? 0 : 1)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      ),
    },
  ];
  tabs.push({
    id: "cambios",
    label: t.tabs.changes,
    content: patches ? (
      <HeroPatchChanges name={detail.name} history={patches} lang={m.lang} t={t.changes} tp={m.patches.heroes} />
    ) : (
      <Unavailable what={t.changes.what} />
    ),
  });
  if (lore.length > 0) {
    tabs.push({
      id: "historia",
      label: t.tabs.lore,
      content: (
        <div className="max-w-[70ch] space-y-4 text-ivory-dim">
          {lore.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      ),
    });
  }

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            breadcrumbLd([
              { name: m.common.home, path: localePath(m.lang, "/") },
              { name: m.common.nav.heroes, path: localePath(m.lang, "/heroes") },
              { name: detail.name, path: localePath(m.lang, `/heroes/${heroId}`) },
            ]),
            {
              "@type": "WebPage",
              "@id": absoluteUrl(localePath(m.lang, `/heroes/${heroId}`)),
              url: absoluteUrl(localePath(m.lang, `/heroes/${heroId}`)),
              name: t.pageName(detail.name),
              inLanguage: m.lang,
              about: { "@type": "Thing", name: detail.name, description: detail.role || undefined },
              primaryImageOfPage: hero?.card ? { "@type": "ImageObject", url: hero.card } : undefined,
              isPartOf: { "@id": absoluteUrl("/#website") },
            },
          ],
        }}
      />
      <p className="pt-8 text-sm">
        <Link href="/heroes" className="uppercase tracking-[0.14em] text-brass">
          {t.back}
        </Link>
      </p>

      <section className="deco-frame relative mt-4 grid gap-8 overflow-hidden bg-[linear-gradient(180deg,var(--wine-raised),var(--ox))] px-6 py-10 sm:px-12 md:grid-cols-[minmax(0,260px)_1fr] md:items-center">
        {hero?.card && (
          <div className="relative mx-auto aspect-[280/300] w-full max-w-[260px] overflow-hidden border border-brass-dim bg-ox-deep">
            <Image src={hero.card} alt={detail.name} fill priority sizes="260px" className="object-cover object-top" />
          </div>
        )}
        <div className="min-w-0">
          <h1 className="break-words font-display text-[clamp(2.2rem,1.3rem+3.4vw,3.8rem)] leading-tight tracking-[0.1em] text-brass">
            {detail.name.toUpperCase()}
          </h1>
          {detail.role && <p className="mt-2 text-xl text-ivory">{detail.role}</p>}
          <ul className="mt-4 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-[0.12em]">
            {[detail.gunTag, ...detail.tags].filter(Boolean).map((t) => (
              <li key={t} className="border px-2.5 py-1 text-ivory-dim" style={{ borderColor: accent }}>
                {t}
              </li>
            ))}
          </ul>
          {detail.playstyle && <p className="mt-5 max-w-[62ch] text-ivory-dim">{detail.playstyle}</p>}
          {stat && (
            <div className="mt-6 flex flex-wrap items-center gap-x-10 gap-y-4">
              <div className="flex flex-col items-center gap-1.5">
                <Dial value={stat.winRate} label={m.common.heroCard.winsLabel(detail.name, pct(stat.winRate))} />
                <Term tip={g.winRate} className="text-[0.7rem] uppercase tracking-[0.12em] text-ivory-dim">
                  {m.common.heroCard.wins}
                </Term>
                <Verdict winRate={stat.winRate} labels={m.common.verdict} />
              </div>
              <dl className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
                <Fact label={<Term tip={g.pickRate}>{t.pick}</Term>} value={pct(stat.pickRate)} />
                <Fact label={<Term tip={g.rank}>{t.rankByWins}</Term>} value={rank ? t.rankOf(rank, heroStats!.stats.length) : "—"} />
                <Fact label={<Term tip={g.kda}>{t.kda}</Term>} value={`${num(stat.kills, 1)} / ${num(stat.deaths, 1)} / ${num(stat.assists, 1)}`} />
                <Fact label={<Term tip={g.matches}>{t.matches30}</Term>} value={compact(stat.matches)} />
              </dl>
            </div>
          )}
        </div>
        {((matchups && (matchups.strong.length > 0 || matchups.weak.length > 0)) || (synergies && synergies.length > 0)) && (
          <div className="flex flex-wrap gap-x-14 gap-y-5 border-t border-brass-dim/60 pt-6 md:col-span-2">
            {synergies && <Synergies title={<Term tip={g.synergy}>{t.synergy}</Term>} list={synergies} heroes={heroById} />}
            {matchups && <Matchups title={<Term tip={g.goodVs}>{t.goodVs}</Term>} tone="win" list={matchups.strong} heroes={heroById} />}
            {matchups && <Matchups title={<Term tip={g.badVs}>{t.badVs}</Term>} tone="loss" list={matchups.weak} heroes={heroById} />}
          </div>
        )}
      </section>

      <HeroSummary
        stat={stat}
        color={accent}
        plan={plan}
        abilities={abilityList}
        early={detail.popular.early}
        itemById={itemById}
        synergies={synergies}
        weak={matchups?.weak}
        heroById={heroById}
      />

      <HeroTabs key={heroId} tabs={tabs} label={t.tabsAria} />
    </>
  );
}

type HeroRef = { id: number; name: string; small: string };

/** Héroes enemigos con los que más gana (verde) o más pierde (rojo), con retrato circular y su porcentaje de victorias. */
async function Matchups({ title, tone, list, heroes }: { title: React.ReactNode; tone: "win" | "loss"; list: Matchup[]; heroes: Map<number, HeroRef> }) {
  const t = (await getT()).heroes.detail;
  const { compact, pct } = await getFormat();
  return (
    <Portraits
      title={title}
      ring={tone === "win" ? "border-win" : "border-loss"}
      text={tone === "win" ? "text-win" : "text-loss"}
      heroes={heroes}
      list={list.map((m) => {
        const name = heroes.get(m.heroId)?.name ?? String(m.heroId);
        return {
          heroId: m.heroId,
          value: pct(m.winRate, 0),
          title: t.vsTitle(name, pct(m.winRate), compact(m.matches)),
          aria: t.vsAria(name, pct(m.winRate)),
        };
      })}
    />
  );
}

/** Compañeros con los que gana más de lo que cabría esperar de los dos por separado. */
async function Synergies({ title, list, heroes }: { title: React.ReactNode; list: Synergy[]; heroes: Map<number, HeroRef> }) {
  const t = (await getT()).heroes.detail;
  const { compact, num, pct } = await getFormat();
  return (
    <Portraits
      title={title}
      ring="border-brass"
      text="text-brass"
      heroes={heroes}
      list={list.map((s) => {
        const name = heroes.get(s.heroId)?.name ?? String(s.heroId);
        return {
          heroId: s.heroId,
          value: `+${num(s.lift * 100, 1)}`,
          title: t.synergyTitle(name, pct(s.winRate), num(s.lift * 100, 1), compact(s.matches)),
          aria: t.synergyAria(name, num(s.lift * 100, 1)),
        };
      })}
    />
  );
}

function Portraits({
  title,
  ring,
  text,
  list,
  heroes,
}: {
  title: React.ReactNode;
  ring: string;
  text: string;
  list: { heroId: number; value: string; title: string; aria: string }[];
  heroes: Map<number, HeroRef>;
}) {
  if (list.length === 0) return null;
  return (
    <div>
      <h2 className="text-xs uppercase tracking-[0.12em] text-ivory-dim">{title}</h2>
      <ul className="mt-2 flex flex-wrap gap-3">
        {list.map((m) => {
          const h = heroes.get(m.heroId);
          return (
            <li key={m.heroId}>
              <Link href={`/heroes/${m.heroId}`} title={m.title} aria-label={m.aria} className="group flex w-11 flex-col items-center gap-1 no-underline">
                <span className={`relative block size-11 overflow-hidden rounded-full border-2 bg-ox-deep transition-transform group-hover:scale-110 ${ring}`}>
                  {h?.small && <Image src={h.small} alt="" fill sizes="44px" className="object-cover object-top" />}
                </span>
                <span className={`text-[0.7rem] font-semibold leading-none ${text}`}>{m.value}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Fact({ label, value }: { label: React.ReactNode; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[0.12em] text-ivory-dim">{label}</dt>
      <dd className="text-lg font-semibold text-ivory">{value}</dd>
    </div>
  );
}

/** Los objetos más comprados de una fase, como llaveros: arte grande, quién lo compra (placa) y cuánto gana. */
async function Phase({ title, list, itemById }: { title: string; list: PopularItem[]; itemById: Map<number, Item> }) {
  const t = (await getT()).heroes.detail;
  const { pct } = await getFormat();
  const top = [...list].sort((a, b) => b.pickRate - a.pickRate).slice(0, 6);
  if (top.length === 0) return null;
  return (
    <div>
      <h3 className="flex items-center gap-3 text-sm font-bold uppercase tracking-[0.16em] text-brass">
        <span className="inline-block size-2 rotate-45 bg-brass" aria-hidden="true" />
        {title}
      </h3>
      <ol className="keyboard mt-4" data-size="sm">
        {top.map((p, i) => {
          const item = itemById.get(p.itemId);
          return (
            <li key={p.itemId}>
              <Link href={`/objetos/${p.itemId}`} className="keytag h-full">
                <span className="keytag-no" aria-hidden="true">{i + 1}</span>
                <span className="keytag-art" data-slot={item?.slot ?? undefined}>
                  {item?.image ? (
                    <Image src={item.image} alt="" width={72} height={72} className="size-[58%] object-contain drop-shadow-[0_4px_6px_rgb(0_0_0/0.6)]" />
                  ) : null}
                </span>
                <span className="keytag-body">
                  <span className="keytag-title text-sm">{item?.name ?? p.itemId}</span>
                  <span className={`keytag-text ${p.winRate >= 0.5 ? "!text-win" : "!text-loss"}`}>{t.itemWins(pct(p.winRate))}</span>
                  <span className="keytag-foot">
                    <span className="plaque" data-tone={i === 0 ? undefined : "ghost"}>{t.itemShare(pct(p.pickRate, 0))}</span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
