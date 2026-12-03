import { LoadingState } from "@/components/Spinner";
import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { getMessages, getT } from "@/i18n/server";
import { getFormat } from "@/i18n/server-format";
import { pageMeta } from "@/lib/seo";
import { heroArtStyle } from "@/lib/hero-art";
import Image from "next/image";
import { Suspense } from "react";
import { RankFilter } from "@/components/RankFilter";
import { type BrowserBadge, type BrowserHero, type BrowserItem, BuildBrowser } from "@/components/BuildBrowser";
import { FilterLink, FilterResults, FilterScope, HeroCombobox, PendingNote } from "@/components/BuildFilters";
import { PageHeader } from "@/components/PageHeader";
import { Unavailable } from "@/components/Unavailable";
import {
  type BuildDetail,
  type BuildStat,
  type Rank,
  getBuildStats,
  getBuildStatsByAuthorRank,
  getBuilds,
  getHeroStats,
  getHeroes,
  getItems,
  getPlayerNames,
  getPlayerRanks,
  getRanks,
  rankImage,
  safe,
} from "@/lib/api";

export async function generateMetadata({ params }: PageProps<"/[lang]/builds">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getMessages(lang).builds;
  return pageMeta({ lang, path: "/builds", title: t.metaTitle, description: t.metaDesc });
}

const ROMAN_SUB = ["", "I", "II", "III", "IV", "V", "VI"];
/** Solo se enseñan las primeras: cada build es una subpetición y Workers gratis admite 50 por visita. */
const SHOWN = 30;
/** Por debajo de este número de partidas el porcentaje es ruido: al ordenar por victorias van al final. */
const MIN_MATCHES = 20;
/** Puestos del podio: las builds más jugadas de todos los héroes, sin filtros. */
const PODIUM = 3;

type Sort = "partidas" | "winrate";
type Filters = { hero: number | null; tier: number | null; build: number | null; sort: Sort };

function sortBuilds<T extends { matches: number; winRate: number }>(list: T[], sort: Sort): T[] {
  if (sort === "partidas") return list;
  const solid = (b: T) => (b.matches >= MIN_MATCHES ? 1 : 0);
  return [...list].sort((a, b) => solid(b) - solid(a) || b.winRate - a.winRate || b.matches - a.matches);
}

function int(v: string | string[] | undefined): number | null {
  const n = typeof v === "string" && v !== "" ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 0 ? n : null;
}

function href(f: Filters, patch: Partial<Filters>): string {
  const next = { ...f, ...patch };
  const q = new URLSearchParams();
  if (next.hero !== null) q.set("heroe", String(next.hero));
  if (next.tier !== null) q.set("rango", String(next.tier));
  if (next.sort !== "partidas") q.set("orden", next.sort);
  if (next.build !== null) q.set("build", String(next.build));
  const s = q.toString();
  return `/builds${s ? `?${s}` : ""}`;
}

export default async function BuildsPage({ searchParams }: PageProps<"/[lang]/builds">) {
  const t = (await getT()).builds;
  return (
    <main className="mx-auto max-w-[1320px] px-4 pb-8 sm:px-8">
      <PageHeader title={t.title} intro={t.intro} />
      <Suspense fallback={<Skeleton />}>
        <BuildsView searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function BuildsView({ searchParams }: { searchParams: PageProps<"/[lang]/builds">["searchParams"] }) {
  const m = await getT();
  const t = m.builds;
  const sp = await searchParams;
  const heroParam = int(sp.heroe);
  const tierParam = int(sp.rango) !== null && int(sp.rango)! >= 1 && int(sp.rango)! <= 11 ? int(sp.rango) : null;

  const f: Filters = { hero: heroParam, tier: tierParam, build: int(sp.build), sort: sp.orden === "winrate" ? "winrate" : "partidas" };

  // Las builds y su detalle se piden ya, en paralelo con lo que necesitan los filtros: los filtros se
  // muestran en cuanto llegan héroes y rangos, y la lista entra después en su propio Suspense.
  const stats = safe(getBuildStatsByAuthorRank(heroParam, tierParam));
  const rows = stats.then((s) => (s && s.builds.length > 0 ? loadRows(s, f) : null));
  const items = safe(getItems(m.lang));
  // El podio no depende de los filtros. Sin filtros, sus builds son las primeras de la lista y salen de la caché.
  const podium = safe(loadPodium());
  const [heroes, ranks, heroStats] = await Promise.all([safe(getHeroes()), safe(getRanks()), safe(getHeroStats())]);

  const playable = new Set(heroStats?.stats.map((s) => s.heroId));
  const heroOptions: BrowserHero[] = (heroes ?? [])
    .filter((h) => playable.size === 0 || playable.has(h.id) || h.id === heroParam)
    .sort((a, b) => a.name.localeCompare(b.name, m.lang))
    .map((h) => ({ id: h.id, name: h.name, small: h.small }));
  const rankOptions = (ranks ?? []).filter((r) => r.tier > 0).sort((a, b) => a.tier - b.tier);

  const heroById = Object.fromEntries((heroes ?? []).map((h) => [h.id, { id: h.id, name: h.name, small: h.small }]));
  const heroCards = Object.fromEntries((heroes ?? []).map((h) => [h.id, { name: h.name, card: h.card }]));
  const rank = rankOptions.find((r) => r.tier === f.tier) ?? null;

  return (
    <FilterScope>
      <Suspense fallback={<PodiumSkeleton />}>
        <Podium podium={podium} heroes={heroCards} />
      </Suspense>

      <div className="mt-10 flex flex-col gap-4 border-y border-brass-dim py-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <HeroCombobox key={f.hero ?? "todos"} heroes={heroOptions} value={f.hero} tier={f.tier} />
          <PendingNote />
        </div>
        <RankFilter
          ranks={rankOptions}
          tier={f.tier}
          hrefFor={(tier) => href(f, { tier, build: null })}
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="w-16 text-xs font-semibold uppercase tracking-[0.14em] text-ivory-dim">{t.sortLabel}</span>
          <nav aria-label={t.sortAria} className="flex flex-wrap gap-1.5">
            {([["partidas", t.sortPlayed], ["winrate", t.sortWinrate]] as const).map(([value, label]) => (
              <FilterLink
                key={value}
                href={href(f, { sort: value, build: null })}
                current={f.sort === value}
                className={`border px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.12em] no-underline transition-colors ${
                  f.sort === value
                    ? "border-brass bg-brass text-ox-deep"
                    : "border-brass-dim text-ivory-dim hover:border-brass hover:text-ivory"
                }`}
              >
                {label}
              </FilterLink>
            ))}
          </nav>
        </div>
      </div>

      <FilterResults>
        <Suspense fallback={<ListSkeleton label={t.loading} />}>
          <Results f={f} stats={stats} rows={rows} heroById={heroById} items={items} rank={rank} allRanks={rankOptions} />
        </Suspense>
      </FilterResults>
    </FilterScope>
  );
}

type PodiumEntry = { stat: BuildStat; detail: BuildDetail | null; author: string | null };

/** Las builds más jugadas de todos los héroes en los últimos 7 días, con su detalle y autor. */
async function loadPodium(): Promise<PodiumEntry[]> {
  const top = (await getBuildStats(null)).builds.slice(0, PODIUM);
  const details = await getBuilds(top.map((b) => b.buildId));
  const names = (await safe(getPlayerNames([...details.values()].map((d) => d.authorId)))) ?? {};
  return top.map((stat) => {
    const detail = details.get(stat.buildId) ?? null;
    return { stat, detail, author: detail ? (names[detail.authorId] ?? null) : null };
  });
}

async function Podium({
  podium: podiumPromise,
  heroes,
}: {
  podium: Promise<PodiumEntry[] | null>;
  heroes: Record<number, { name: string; card: string }>;
}) {
  const t = (await getT()).builds;
  const { pct, compact, num } = await getFormat();
  const podium = await podiumPromise;
  // Sin datos no ocupa sitio: la lista de abajo ya explica si la API no responde.
  if (!podium || podium.length === 0) return null;
  return (
    <section aria-labelledby="podio-titulo" className="mt-10">
      <h2 id="podio-titulo" className="section-title">{t.podium.title}</h2>
      <p className="mt-2 max-w-[64ch] text-sm text-ivory-dim">{t.podium.intro}</p>
      <ol className="build-podium mt-6">
        {podium.map(({ stat, detail, author }, i) => {
          const hero = heroes[stat.heroId];
          return (
            <li key={stat.buildId} data-place={i + 1}>
              <FilterLink
                href={href({ hero: stat.heroId, tier: null, build: stat.buildId, sort: "partidas" }, {})}
                className="build-podium-link group"
              >
                <span className="build-podium-art hero-art-box">
                  {hero?.card && (
                    <Image src={hero.card} alt="" fill sizes="144px" className="hero-art" style={heroArtStyle(stat.heroId)} />
                  )}
                </span>
                <span className="build-podium-info">
                  <span className="sr-only">{t.podium.place(i + 1)}</span>
                  <span className="line-clamp-2 text-lg leading-snug font-semibold break-words text-ivory group-hover:text-brass">
                    {detail?.name || t.browser.buildN(stat.buildId)}
                  </span>
                  <span className="text-sm text-ivory-dim">
                    {hero?.name ?? t.unknownHero(stat.heroId)}
                    {author && `${t.browser.by}${author}`}
                  </span>
                  <span className="build-podium-stats">
                    <span>
                      <span className="block text-xs text-ivory-dim">{t.browser.wins}</span>
                      <span className={`text-xl font-bold tabular-nums ${stat.winRate >= 0.5 ? "text-win" : "text-loss"}`}>
                        {pct(stat.winRate)}
                      </span>
                    </span>
                    <span>
                      <span className="block text-xs text-ivory-dim">{t.browser.matches}</span>
                      <span className="text-xl font-bold text-ivory tabular-nums">{compact(stat.matches)}</span>
                    </span>
                  </span>
                </span>
                <span className="build-podium-step" aria-hidden="true">{num(i + 1)}</span>
              </FilterLink>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Hueco del podio mientras llega, para que los filtros no salten al aparecer. */
function PodiumSkeleton() {
  return (
    <div aria-hidden="true" className="mt-10">
      <div className="h-9 w-64 max-w-full bg-wine/40" />
      <div className="mt-3 h-4 w-80 max-w-full bg-wine/30" />
      <ol className="build-podium mt-6">
        {[1, 2, 3].map((place) => (
          <li key={place} data-place={place}>
            <span className="build-podium-link">
              <span className="build-podium-art bg-wine/60" />
              <span className="build-podium-info">
                <span className="h-5 w-40 max-w-full bg-wine/40" />
                <span className="h-4 w-24 bg-wine/30" />
                <span className="h-11 w-36 max-w-full bg-wine/30" />
              </span>
              <span className="build-podium-step">{place}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

type Stats = Awaited<ReturnType<typeof getBuildStatsByAuthorRank>>;
type Rows = Awaited<ReturnType<typeof loadRows>>;

/**
 * Detalle de las builds visibles y nombre y rango de sus autores (no lanza: lo que falla queda fuera).
 * Las builds llegan ya filtradas por el rango del autor y solo se pide el detalle de las que se muestran:
 * en Workers gratis cada visita admite 50 subpeticiones y cada build es una.
 */
async function loadRows(stats: Stats, f: Filters) {
  const ordered = sortBuilds(stats.builds, f.sort);
  const ids = ordered.slice(0, SHOWN).map((b) => b.buildId);
  if (f.build !== null && ordered.some((b) => b.buildId === f.build)) ids.push(f.build);
  const detailById = await getBuilds(ids);
  const authorIds = [...detailById.values()].map((d) => d.authorId);
  const [names, ranks] = await Promise.all([safe(getPlayerNames(authorIds)), safe(getPlayerRanks(authorIds))]);
  return { ordered, detailById, names: names ?? {}, ranks: ranks ?? {} };
}

async function Results({
  f,
  stats: statsPromise,
  rows: rowsPromise,
  heroById,
  items: itemsPromise,
  rank,
  allRanks,
}: {
  f: Filters;
  stats: Promise<Stats | null>;
  rows: Promise<Rows | null>;
  heroById: Record<number, BrowserHero>;
  items: Promise<Awaited<ReturnType<typeof getItems>> | null>;
  rank: Rank | null;
  allRanks: Rank[];
}) {
  const t = (await getT()).builds;
  const { date, num } = await getFormat();
  const [stats, loaded, items] = await Promise.all([statsPromise, rowsPromise, itemsPromise]);
  if (!stats) {
    return (
      <div className="mt-8">
        <Unavailable what={t.what} />
      </div>
    );
  }
  if (stats.builds.length === 0 || !loaded) {
    if (f.tier !== null) {
      return (
        <p className="mt-8 max-w-[64ch] text-ivory-dim">
          {t.noneForRank(num(stats.pool), heroName(f, heroById, t), rank?.name ?? "")}{" "}
          <FilterLink href={href(f, { tier: null, build: null })} className="text-brass underline">
            {t.allRanks}
          </FilterLink>
          .
        </p>
      );
    }
    return (
      <p className="mt-8 max-w-[64ch] text-ivory-dim">
        {t.noneThisWeek}
      </p>
    );
  }

  const { ordered: matching, detailById, names, ranks } = loaded;
  const badges: Record<number, BrowserBadge> = {};
  for (const [id, r] of Object.entries(ranks)) {
    const info = allRanks.find((x) => x.tier === r.tier);
    const img = info?.images[`large_subrank${r.subrank}_webp`] ?? info?.images[`large_subrank${r.subrank}`] ?? rankImage(allRanks, r.tier, r.subrank);
    const name = info?.name;
    if (img && name) badges[Number(id)] = { image: img, label: `${name} ${ROMAN_SUB[r.subrank] ?? r.subrank}` };
  }

  const shown = matching.slice(0, SHOWN);
  const selected = matching.find((b) => b.buildId === f.build) ?? null;
  const list = !selected || shown.some((b) => b.buildId === selected.buildId) ? shown : [selected, ...shown];

  const itemMap: Record<number, BrowserItem> = {};
  for (const i of items ?? []) {
    if (i.type !== "upgrade") continue;
    itemMap[i.id] = {
      name: i.name,
      image: i.image,
      slot: i.slot,
      tier: i.tier,
      upgrade: true,
      cost: i.cost,
      quip: i.quip,
      inShop: i.inShop,
    };
  }

  return (
    <>
      <p className="mt-4 text-sm text-ivory-dim">
        {f.tier === null
          ? t.summaryAll(num(stats.builds.length), date(stats.since))
          : t.summaryRank(num(matching.length), rank?.name ?? "", num(stats.pool), date(stats.since))}
        {" · "}
        {heroName(f, heroById, t)}.
        {f.sort === "winrate" && t.sortedNote(MIN_MATCHES)}
        {matching.length > SHOWN && (f.sort === "winrate" ? t.topWinrate(SHOWN) : t.topPlayed(SHOWN))}
      </p>
      <BuildBrowser
        key={`${f.hero}-${f.tier}-${f.sort}`}
        rows={list.map((b) => {
          const d = detailById.get(b.buildId) ?? null;
          return {
            stat: b,
            detail: d,
            author: d ? (names[d.authorId] ?? null) : null,
            badge: d ? (badges[d.authorId] ?? null) : null,
          };
        })}
        initialId={selected?.buildId ?? null}
        heroes={heroById}
        items={itemMap}
        tier={null}
        rankName={null}
        moreHref={null}
        moreCount={0}
      />
    </>
  );
}

function heroName(f: Filters, heroById: Record<number, BrowserHero>, t: Messages["builds"]): string {
  return f.hero !== null ? (heroById[f.hero]?.name ?? t.unknownHero(f.hero)) : t.allHeroesLower;
}

async function Skeleton() {
  const t = (await getT()).builds;
  return (
    <div aria-busy="true" aria-label={t.loadingAria}>
      <PodiumSkeleton />
      <LoadingState label={t.loading} className="mt-8" />
      <div className="mt-8 h-32 border-y border-brass-dim" />
      <SkeletonRows />
    </div>
  );
}

/** Mientras llega la lista (los filtros ya están en pantalla). */
function ListSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true">
      <LoadingState label={label} className="mt-6" />
      <SkeletonRows />
    </div>
  );
}

function SkeletonRows() {
  return (
    <ul className="mt-10 border border-brass-dim bg-ox-deep" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i} className="flex gap-3 border-b border-brass-dim/40 px-4 py-3">
          <span className="size-11 bg-wine/60" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="h-4 w-1/3 bg-wine/40" />
            <span className="h-3 w-1/5 bg-wine/30" />
          </span>
        </li>
      ))}
    </ul>
  );
}
