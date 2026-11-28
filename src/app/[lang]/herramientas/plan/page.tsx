import type { Metadata } from "next";
import Image from "next/image";
import { type CSSProperties, Suspense } from "react";
import Link from "@/components/Link";
import { type IconName, Icon } from "@/components/Icons";
import { PageHeader } from "@/components/PageHeader";
import { PlanTile } from "@/components/PlanTile";
import { LoadingState } from "@/components/Spinner";
import { Unavailable } from "@/components/Unavailable";
import { isLocale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { getMessages, getT } from "@/i18n/server";
import { getFormat } from "@/i18n/server-format";
import { type Rank, getRanks, safe } from "@/lib/api";
import type { Format } from "@/lib/format";
import { type GameRules, type MatchAverages, type SoulSource, WIKI, getGameRules, getMatchAverages } from "@/lib/game-plan";
import { pageMeta } from "@/lib/seo";

const PATH = "/herramientas/plan";
/** Por debajo de estas partidas, las medias de un rango bailan mucho de una semana a otra. */
const SMALL_SAMPLE = 300;
/** La regla cubre al menos 40 minutos, o la duración media redondeada a 5 si es mayor. */
const MIN_RULER_S = 40 * 60;
/** Límites de las fases, en segundos: líneas hasta el 10, medio juego hasta el 25. */
const PHASE_ENDS = [600, 1500] as const;

export async function generateMetadata({ params }: PageProps<"/[lang]/herramientas/plan">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getMessages(lang).plan;
  return pageMeta({ lang, path: PATH, title: t.metaTitle, description: t.metaDesc });
}

type SP = PageProps<"/[lang]/herramientas/plan">["searchParams"];

export default async function PlanPage({ searchParams }: PageProps<"/[lang]/herramientas/plan">) {
  const t = (await getT()).plan;
  return (
    <main className="mx-auto max-w-[1320px] px-4 pb-8 sm:px-8">
      <PageHeader title={t.title} intro={t.intro} />
      <Suspense fallback={<LoadingState label={t.loading} className="mt-10" />}>
        <Plan searchParams={searchParams} />
      </Suspense>
      <p className="mt-14 max-w-[78ch] text-sm text-ivory-dim">
        {t.credit}{" "}
        <a href="https://deadlock-api.com/" className="text-brass underline">
          deadlock-api.com
        </a>
        {t.wikiCredit}{" "}
        <a href={WIKI.url} className="text-brass underline">
          deadlock.wiki
        </a>
        {t.creditAfter}
      </p>
    </main>
  );
}

async function Plan({ searchParams }: { searchParams: SP }) {
  const m = await getT();
  const t = m.plan;
  const fmt = await getFormat();
  const sp = await searchParams;
  const n = typeof sp.rango === "string" ? Number(sp.rango) : NaN;
  const tier = Number.isInteger(n) && n >= 1 && n <= 11 ? n : null;
  const [rules, avg, ranks] = await Promise.all([safe(getGameRules()), safe(getMatchAverages(tier)), safe(getRanks())]);
  if (!rules) {
    return (
      <div className="mt-8">
        <Unavailable what={t.what} />
      </div>
    );
  }
  const rankOptions = (ranks ?? []).filter((r) => r.tier > 0).sort((a, b) => a.tier - b.tier);
  const rank = rankOptions.find((r) => r.tier === tier) ?? null;
  // Sin partidas en ese rango no hay medias que enseñar.
  const real = avg && avg.matches > 0 ? avg : null;
  const events = buildEvents(rules, real, t, fmt);

  return (
    <>
      {rankOptions.length > 0 && <RankLinks ranks={rankOptions} tier={tier} />}
      <Phases events={events} t={t} fmt={fmt} />
      <Timeline rules={rules} avg={real} />
      <div className="mt-16 grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-14 lg:grid-cols-2">
        <Sources avg={real} rank={rank} />
        <Rewards rules={rules} />
      </div>
    </>
  );
}

/** Chips de rango: cada uno recarga la página con las medias de partidas de ese rango. */
async function RankLinks({ ranks, tier }: { ranks: Rank[]; tier: number | null }) {
  const c = (await getT()).common;
  const chip = (active: boolean) =>
    `flex h-9 items-center gap-1.5 border px-2.5 text-xs font-semibold uppercase tracking-[0.1em] no-underline transition-colors ${
      active ? "border-brass bg-brass text-ox-deep" : "border-brass-dim text-ivory-dim hover:border-brass hover:text-ivory"
    }`;
  return (
    <nav aria-label={c.rank} className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="w-16 text-xs font-semibold uppercase tracking-[0.14em] text-ivory-dim">{c.rank}</span>
      <ul className="flex flex-wrap gap-1.5">
        <li>
          <Link href={PATH} scroll={false} aria-current={tier === null ? "true" : undefined} className={chip(tier === null)}>
            {c.all}
          </Link>
        </li>
        {ranks.map((r) => {
          const img = r.images.large_webp ?? r.images.large;
          return (
            <li key={r.tier}>
              <Link
                href={`${PATH}?rango=${r.tier}`}
                scroll={false}
                aria-current={tier === r.tier ? "true" : undefined}
                className={chip(tier === r.tier)}
              >
                {img && <Image src={img} alt="" width={22} height={22} className="size-[22px] object-contain" />}
                {r.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/* ---------- Eventos de la partida ---------- */

type Glyph = "crate" | "midCrate" | "vault" | "tower" | "flag" | "levelUp" | "souls";
type Art = { src: string } | { glyph: Glyph } | { buffs: string[] };
type PlanEvent = {
  key: string;
  at: number;
  title: string;
  art: Art;
  /** Hora aproximada: media de partidas reales o aparición con margen. */
  approx?: boolean;
  /** Media de partidas reales (no una regla del juego). */
  real?: boolean;
  /** Cifra grande que se ve bajo la imagen, con su unidad. */
  badge?: { value: string; note?: string };
  /** Líneas del globo. */
  tip: string[];
};

type PlanT = Messages["plan"];

const pic = (src: string | null, glyph: Glyph): Art => (src ? { src } : { glyph });

/** Lo que pasa en una partida, en orden: reglas del juego, datos de la wiki y medias reales. */
function buildEvents(rules: GameRules, avg: MatchAverages | null, t: PlanT, fmt: Format): PlanEvent[] {
  const { duration, num, pct } = fmt;
  const dur = (s: number) => duration(Math.round(s));
  const chance = (p: number) => pct(p / 100, 0);
  const e = t.events;
  const b = t.badge;
  const x = t.tip;
  const { camps, breakables, toughCrates, powerups, bridgeBuff, midBoss, rejuv, objectives, art } = rules;
  const souls = (v: number | null, note: string = b.souls) => (v === null ? undefined : { value: num(v), note });
  const crateBadge =
    breakables.chance !== null && breakables.souls !== null
      ? { value: num(breakables.souls), note: b.chance(chance(breakables.chance)) }
      : undefined;
  const lines = (...l: (string | false | null)[]) => l.filter((v): v is string => !!v);
  const growth = rules.campGrowthPct !== null && x.growth(pct(rules.campGrowthPct / 100, 2));
  const list: PlanEvent[] = [];

  const camp = (key: "weak" | "medium" | "strong" | "sinners", src: string | null) => {
    const c = camps[key];
    if (c.first === null) return;
    list.push({
      key,
      at: c.first,
      title: e[key],
      art: pic(src, "vault"),
      badge: souls(c.souls, key === "sinners" ? b.souls : b.perUnit),
      tip: lines(c.every !== null && x.every(dur(c.every)), growth),
    });
  };

  camp("weak", art.weak);
  if (breakables.first !== null) {
    list.push({
      key: "breakables",
      at: breakables.first,
      title: e.breakables,
      art: { glyph: "crate" },
      badge: crateBadge,
      tip: lines(
        breakables.every !== null && x.every(dur(breakables.every)),
        breakables.perMin !== null && x.perMin(num(breakables.perMin)),
        toughCrates.souls !== null && x.tough(num(toughCrates.souls)),
        powerups.chance !== null && x.powerups(chance(powerups.chance)),
      ),
    });
  }
  camp("medium", art.medium);
  if (bridgeBuff.first !== null) {
    list.push({
      key: "bridge",
      at: bridgeBuff.first,
      title: e.bridge,
      art: art.buffs.length > 0 ? { buffs: art.buffs } : { glyph: "levelUp" },
      badge: { value: b.buff },
      tip: lines(x.bridge, bridgeBuff.every !== null && x.every(dur(bridgeBuff.every))),
    });
  }
  if (avg?.firstObjective) {
    list.push({
      key: "objective",
      at: avg.firstObjective,
      title: e.objective,
      art: { glyph: "tower" },
      approx: true,
      real: true,
      badge: souls(objectives.guardian),
      tip: [x.objective, x.real],
    });
  }
  camp("strong", art.strong);
  camp("sinners", null);
  list.push({
    key: "urn",
    at: WIKI.urn.first,
    title: e.urn,
    art: pic(art.urn, "souls"),
    badge: souls(WIKI.urn.souls),
    tip: [x.urn(WIKI.urn.buffs), x.clock(dur(WIKI.urn.every)), x.perMin(num(WIKI.urn.perMin)), x.wiki],
  });
  list.push({
    key: "midCrates",
    at: WIKI.midCrates.first,
    title: e.midCrates,
    art: { glyph: "midCrate" },
    badge: crateBadge,
    tip: [x.midCrates, x.every(dur(WIKI.midCrates.every)), x.wiki],
  });
  list.push({
    key: "rift",
    at: WIKI.rift.first,
    title: e.rift,
    art: pic(art.rift, "flag"),
    approx: true,
    badge: souls(WIKI.rift.souls, b.team),
    tip: [x.rift, x.every(`≈${dur(WIKI.rift.every)}`), x.perMin(num(WIKI.rift.perMin)), x.wiki],
  });
  if (avg?.firstMidBoss) {
    list.push({
      key: "midBoss",
      at: avg.firstMidBoss,
      title: e.midBoss,
      art: pic(art.midBoss, "tower"),
      approx: true,
      real: true,
      badge: souls(midBoss.souls),
      tip: lines(
        avg.midBossRate !== null && x.midBoss(pct(avg.midBossRate, 0)),
        rejuv.duration !== null && x.rejuv(dur(rejuv.duration)),
        x.midBossRespawn(WIKI.midBossRespawns.map(dur).join(" → ")),
        midBoss.perMin !== null && x.perMin(num(midBoss.perMin)),
        x.real,
      ),
    });
  }

  // El orden es estable: a igual minuto se respeta el orden en que se añadieron.
  return list.sort((p, q) => p.at - q.at);
}

/* ---------- Arte de cada evento ---------- */

/** Dibujos de latón para lo que la API no trae con imagen (mismo trazo que el resto de iconos). */
function GlyphArt({ glyph }: { glyph: Glyph }) {
  const p = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;
  return (
    <svg viewBox="0 0 64 64" className="plan-glyph" aria-hidden="true" {...p}>
      {glyph === "crate" || glyph === "midCrate" ? (
        <>
          <path d="M12 22 32 12l20 10v22L32 54 12 44z" />
          <path d="M12 22l20 10 20-10M32 32v22" />
          <path d="M19 25.5v15M25 28.5v15M39 28.5v15M45 25.5v15" strokeWidth={1.2} opacity={0.6} />
          {glyph === "midCrate" && <path d="M32 5l3 3-3 3-3-3z" fill="currentColor" />}
        </>
      ) : glyph === "vault" ? (
        <>
          <rect x="13" y="12" width="34" height="42" rx="4" />
          <rect x="18" y="19" width="24" height="13" rx="2" />
          <path d="M26 19v13M34 19v13" />
          <path d="M18 40h24M18 46h24" strokeWidth={1.2} opacity={0.6} />
          <path d="M47 26h5V14" />
          <circle cx="52" cy="11" r="3" />
        </>
      ) : glyph === "tower" ? (
        <>
          <path d="M22 54V24l10-12 10 12v30z" />
          <path d="M17 54h30M27 54V42a5 5 0 0110 0v12" />
          <path d="M28 28h8" strokeWidth={1.2} opacity={0.6} />
        </>
      ) : glyph === "flag" ? (
        <>
          <path d="M18 56V9" />
          <path d="M18 11h28l-6 9 6 9H18" />
          <path d="M26 17v6M34 17v6" strokeWidth={1.2} opacity={0.6} />
        </>
      ) : glyph === "levelUp" ? (
        <>
          <path d="M18 34l14-14 14 14" />
          <path d="M18 48l14-14 14 14" opacity={0.6} />
        </>
      ) : (
        <>
          <circle cx="32" cy="32" r="18" />
          <path d="M32 20l7 12-7 12-7-12z" />
        </>
      )}
    </svg>
  );
}

function EventArt({ art, size }: { art: Art; size: number }) {
  if ("src" in art) {
    return <Image src={art.src} alt="" width={size} height={size} className="plan-art-img" />;
  }
  if ("buffs" in art) {
    return (
      <span className="plan-art-buffs">
        {art.buffs.map((src) => (
          <Image key={src} src={src} alt="" width={size / 2} height={size / 2} />
        ))}
      </span>
    );
  }
  return <GlyphArt glyph={art.glyph} />;
}

/* ---------- Fases: una ficha ilustrada por aparición ---------- */

function Phases({ events, t, fmt }: { events: PlanEvent[]; t: PlanT; fmt: Format }) {
  const dur = (s: number) => fmt.duration(Math.round(s));
  const p = t.phases;
  const phases = [
    { key: "lanes", ...p.lanes, events: events.filter((e) => e.at < PHASE_ENDS[0]) },
    { key: "mid", ...p.mid, events: events.filter((e) => e.at >= PHASE_ENDS[0] && e.at < PHASE_ENDS[1]) },
    { key: "late", ...p.late, events: events.filter((e) => e.at >= PHASE_ENDS[1]) },
  ].filter((ph) => ph.events.length > 0);
  return (
    <section aria-labelledby="fases" className="mt-12">
      <h2 id="fases" className="sr-only">{p.title}</h2>
      {phases.map((ph) => (
        <section key={ph.key} aria-labelledby={`fase-${ph.key}`} className="plan-phase">
          <header>
            <h3 id={`fase-${ph.key}`} className="plan-phase-name">
              {ph.name}
            </h3>
            <p className="plan-phase-range">{ph.range}</p>
          </header>
          <ol className="plan-tiles">
            {ph.events.map((ev) => (
              <li key={ev.key}>
                <PlanTile
                  real={ev.real}
                  tip={ev.tip.map((line) => (
                    <span key={line} className="plan-bubble-line">
                      {line}
                    </span>
                  ))}
                >
                  <span className="plan-plaque">
                    {ev.approx && <span aria-label={t.approx}>≈</span>}
                    {dur(ev.at)}
                  </span>
                  <span className="plan-stage">
                    <EventArt art={ev.art} size={96} />
                  </span>
                  <span className="plan-tile-name">{ev.title}</span>
                  {ev.badge && (
                    <span className="plan-badge">
                      <b>{ev.badge.value}</b> {ev.badge.note}
                    </span>
                  )}
                </PlanTile>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </section>
  );
}

/* ---------- Regla de la partida ---------- */

type RuleRow = { key: string; label: string; art: Art; first: number | null; every: number | null; approx?: boolean };
type Band = { from: number; to: number; label: string };
type RealMark = { key: string; at: number; label: string };

async function Timeline({ rules, avg }: { rules: GameRules; avg: MatchAverages | null }) {
  const plan = (await getT()).plan;
  const t = plan.timeline;
  const e = plan.events;
  const { art } = rules;
  const { duration } = await getFormat();
  const dur = (s: number) => duration(Math.round(s));
  const end = Math.max(MIN_RULER_S, avg?.duration ? Math.ceil(avg.duration / 300) * 300 : 0);
  const x = (s: number) => `${Math.min(100, (s / end) * 100)}%`;

  const rows: RuleRow[] = [
    { key: "weak", label: e.weak, art: pic(art.weak, "vault"), ...rules.camps.weak },
    { key: "breakables", label: e.breakables, art: { glyph: "crate" }, first: rules.breakables.first, every: rules.breakables.every },
    { key: "medium", label: e.medium, art: pic(art.medium, "vault"), ...rules.camps.medium },
    { key: "bridge", label: e.bridge, art: art.buffs.length > 0 ? { buffs: art.buffs } : { glyph: "levelUp" }, ...rules.bridgeBuff },
    { key: "strong", label: e.strong, art: pic(art.strong, "vault"), ...rules.camps.strong },
    { key: "sinners", label: e.sinners, art: { glyph: "vault" }, ...rules.camps.sinners },
    { key: "urn", label: e.urn, art: pic(art.urn, "souls"), first: WIKI.urn.first, every: WIKI.urn.every },
    { key: "rift", label: e.rift, art: pic(art.rift, "flag"), first: WIKI.rift.first, every: WIKI.rift.every, approx: true },
  ];
  const spawns = rows.filter((r) => r.first !== null);

  const lv = rules.powerups.levels.filter((m) => m * 60 < end);
  const bands: Band[] = lv.map((m, i) => ({ from: m * 60, to: (lv[i + 1] ?? end / 60) * 60, label: t.level(i + 1) }));

  const marks: RealMark[] = avg
    ? [
        { key: "objective", at: avg.firstObjective, label: t.marks.objective },
        { key: "midBoss", at: avg.firstMidBoss, label: t.marks.midBoss },
        { key: "end", at: avg.duration, label: t.marks.end },
      ].flatMap((m) => (m.at === null ? [] : [{ ...m, at: m.at }]))
    : [];

  const minutes = Array.from({ length: end / 60 + 1 }, (_, i) => i);
  const rowCount = spawns.length + (bands.length > 0 ? 1 : 0) + (marks.length > 0 ? 1 : 0);

  return (
    <section aria-labelledby="regla" className="mt-16">
      <h2 id="regla" className="hero-heading">{t.title}</h2>
      <figure className="plan-frame mt-5">
        <div className="plan-scroll" role="region" aria-label={t.aria} tabIndex={0}>
          <div className="plan-grid">
            <div className="plan-corner" aria-hidden="true" />
            <div className="plan-axis" aria-hidden="true">
              {minutes.map((m) => {
                const major = m % 5 === 0;
                return (
                  <span key={m} className="plan-tick" data-major={major || undefined} style={{ left: x(m * 60) }}>
                    {major && <span className="plan-tick-label">{m === end / 60 ? `${m} ${t.minutes}` : m}</span>}
                  </span>
                );
              })}
            </div>

            {marks.length > 0 && (
              <div className="plan-guides" aria-hidden="true" style={{ gridRow: `2 / span ${rowCount}` }}>
                {marks.map((m) => (
                  <span key={m.key} className="plan-guide" style={{ left: x(m.at) }} />
                ))}
              </div>
            )}

            {spawns.map((r, i) => {
              const ticks: number[] = [];
              if (r.first !== null && r.every !== null) for (let s = r.first + r.every; s <= end; s += r.every) ticks.push(s);
              const first = r.first !== null ? `${r.approx ? "≈" : ""}${dur(r.first)}` : "";
              return (
                <div key={r.key} className="contents">
                  <div className="plan-label">
                    <span className="plan-mini" aria-hidden="true">
                      <EventArt art={r.art} size={30} />
                    </span>
                    <span className="plan-name">{r.label}</span>
                    <span className="sr-only">
                      {first}
                      {r.every !== null && `. ${plan.tip.every(dur(r.every))}`}
                    </span>
                  </div>
                  <div className="plan-track" aria-hidden="true" style={{ "--i": i } as CSSProperties}>
                    {r.first !== null && (
                      <>
                        <span className="plan-line" style={{ left: x(r.first) }} />
                        {ticks.map((s) => (
                          <span key={s} className="plan-respawn" style={{ left: x(s) }} />
                        ))}
                        <span className="plan-first" style={{ left: x(r.first) }} />
                        <span className="plan-time" style={{ left: x(r.first) }}>
                          {first}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {bands.length > 0 && (
              <div className="contents">
                <div className="plan-label">
                  <span className="plan-name">{t.powerups}</span>
                </div>
                <div className="plan-track" aria-hidden="true">
                  {bands.map((b, i) => (
                    <span
                      key={b.from}
                      className="plan-band"
                      data-level={i + 1}
                      style={{ left: x(b.from), width: `calc(${((b.to - b.from) / end) * 100}% - 2px)` }}
                    >
                      <span className="plan-band-label">{b.label}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {marks.length > 0 && (
              <div className="contents">
                <div className="plan-label">
                  <span className="plan-name">{t.real}</span>
                </div>
                <div className="plan-track plan-track-real" aria-hidden="true">
                  {marks.map((m, i) => (
                    <span key={m.key} className="plan-real" style={{ left: x(m.at) }}>
                      <span
                        className="plan-real-label"
                        data-side={i % 2 ? "below" : "above"}
                        data-anchor={m.at / end > 0.8 ? "end" : undefined}
                      >
                        {m.label} <b>≈{dur(m.at)}</b>
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        <figcaption className="plan-key">
          <span className="flex items-center gap-2">
            <span className="plan-key-first" aria-hidden="true" />
            {t.keyFirst}
          </span>
          <span className="flex items-center gap-2">
            <span className="plan-key-respawn" aria-hidden="true" />
            {t.keyRespawn}
          </span>
          {marks.length > 0 && (
            <span className="flex items-center gap-2">
              <span className="plan-key-real" aria-hidden="true" />
              {t.keyReal}
            </span>
          )}
        </figcaption>
      </figure>
      <p className="mt-2 text-xs text-ivory-dim md:hidden">{t.scrollHint}</p>
    </section>
  );
}

/* ---------- Fuentes de almas ---------- */

const SOURCE_ICONS: Record<SoulSource | "rest", IconName> = {
  lane: "users",
  players: "swords",
  neutrals: "target",
  breakables: "chest",
  bosses: "trophy",
  assists: "shield",
  treasure: "gauge",
  teamBonus: "bolt",
  items: "hammer",
  rest: "list",
};
/** Fuentes que se enseñan sueltas; las demás se suman en "Resto". */
const TOP_SOURCES = 5;

async function Sources({ avg, rank }: { avg: MatchAverages | null; rank: Rank | null }) {
  const t = (await getT()).plan.sources;
  const { compact, pct } = await getFormat();
  if (!avg || avg.sources.length === 0) {
    return (
      <section aria-labelledby="fuentes">
        <h2 id="fuentes" className="hero-heading">{t.title}</h2>
        <div className="mt-5">
          <Unavailable what={t.title.toLowerCase()} />
        </div>
      </section>
    );
  }
  const total = avg.sources.reduce((a, s) => a + s.souls, 0);
  const rest = avg.sources.slice(TOP_SOURCES).reduce((a, s) => a + s.souls, 0);
  const rows: { key: SoulSource | "rest"; souls: number }[] = [
    ...avg.sources.slice(0, TOP_SOURCES),
    ...(rest > 0 ? [{ key: "rest" as const, souls: rest }] : []),
  ];
  const max = Math.max(...rows.map((r) => r.souls));
  return (
    <section aria-labelledby="fuentes">
      <h2 id="fuentes" className="hero-heading">{t.title}</h2>
      <ul className="plan-bars mt-5">
        {rows.map((s) => (
          <li key={s.key}>
            <Icon name={SOURCE_ICONS[s.key]} size={22} className="text-brass" />
            <span className="plan-bar-name">{s.key === "rest" ? t.rest : t.names[s.key]}</span>
            <span className="plan-bar-track" aria-hidden="true">
              <span className="plan-bar" style={{ width: `${(s.souls / max) * 100}%` }} />
            </span>
            <span className="plan-bar-value">{pct(s.souls / total, 0)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-ivory-dim">{t.sample(compact(avg.matches), rank?.name ?? null)}</p>
      {avg.matches < SMALL_SAMPLE && <p className="mt-1 text-xs text-ivory-dim">{t.small}</p>}
    </section>
  );
}

/* ---------- Premios por objetivos ---------- */

async function Rewards({ rules }: { rules: GameRules }) {
  const t = (await getT()).plan.rewards;
  const { num } = await getFormat();
  const { objectives, heroKill } = rules;
  const n = (v: number | null) => (v === null ? null : num(v));
  const items: { key: keyof typeof t.rows; icon: IconName; value: string | null }[] = [
    { key: "guardian", icon: "shield", value: n(objectives.guardian) },
    { key: "walker", icon: "shield", value: n(objectives.walker) },
    { key: "baseGuardians", icon: "shield", value: n(objectives.baseGuardians) },
    { key: "shrines", icon: "trophy", value: n(objectives.shrines) },
    {
      key: "kill",
      icon: "swords",
      value: heroKill.min === null || heroKill.max === null ? null : `${num(heroKill.min)}–${num(heroKill.max)}`,
    },
    { key: "firstBlood", icon: "target", value: heroKill.firstBlood === null ? null : `+${num(heroKill.firstBlood)}` },
  ];
  return (
    <section aria-labelledby="premios">
      <h2 id="premios" className="hero-heading">{t.title}</h2>
      <ul className="plan-bounties mt-5">
        {items.map(
          (i) =>
            i.value !== null && (
              <li key={i.key}>
                <Icon name={i.icon} size={26} className="text-brass" />
                <span className="plan-bounty-value">{i.value}</span>
                <span className="plan-bounty-name">{t.rows[i.key]}</span>
              </li>
            ),
        )}
      </ul>
      <p className="mt-4 text-xs text-ivory-dim">{t.split}</p>
    </section>
  );
}
