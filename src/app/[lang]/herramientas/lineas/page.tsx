import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import Link from "@/components/Link";
import { HeroSlotSelect } from "@/components/HeroSlotSelect";
import { PageHeader } from "@/components/PageHeader";
import { Term } from "@/components/Term";
import { LoadingState } from "@/components/Spinner";
import { Unavailable } from "@/components/Unavailable";
import { isLocale, localePath } from "@/i18n/config";
import { getMessages, getT } from "@/i18n/server";
import { getFormat } from "@/i18n/server-format";
import { type Hero, getHeroes, safe } from "@/lib/api";
import { type Duo, type LanePoint, getDuos, getLaneCurve } from "@/lib/lanes";
import { pageMeta } from "@/lib/seo";

const PATH = "/herramientas/lineas";
/** Mínimos de partidas para entrar en cada clasificación: por debajo, el orden lo decide el azar. */
const MIN_TOP = 500;
const MIN_PARTNER = 100;
const MIN_RIVAL = 100;
const SMALL_SAMPLE = 100;
const SLOTS = ["a", "b", "c", "d"] as const;

export async function generateMetadata({ params }: PageProps<"/[lang]/herramientas/lineas">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getMessages(lang).lanes;
  return pageMeta({ lang, path: PATH, title: t.metaTitle, description: t.metaDesc });
}

type SP = PageProps<"/[lang]/herramientas/lineas">["searchParams"];

export default async function LanesPage({ searchParams }: PageProps<"/[lang]/herramientas/lineas">) {
  const t = (await getT()).lanes;
  return (
    <main className="mx-auto max-w-[1320px] px-4 pb-8 sm:px-8">
      <PageHeader title={t.title} intro={t.intro} centered />
      <Suspense fallback={<LoadingState label={t.loading} className="mt-10" />}>
        <Lanes searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Lanes({ searchParams }: { searchParams: SP }) {
  const m = await getT();
  const t = m.lanes;
  const sp = await searchParams;
  const heroes = await safe(getHeroes());
  if (!heroes) {
    return (
      <div className="mt-8">
        <Unavailable what={t.what} />
      </div>
    );
  }
  const list = heroes.filter((h) => h.playable).sort((a, b) => a.name.localeCompare(b.name, m.lang));
  const byId = new Map(heroes.map((h) => [h.id, h]));
  const valid = new Set(list.map((h) => h.id));
  const picked = Object.fromEntries(
    SLOTS.map((s) => {
      const v = sp[s];
      const n = typeof v === "string" ? Number(v) : NaN;
      return [s, valid.has(n) ? n : null];
    }),
  ) as Record<(typeof SLOTS)[number], number | null>;
  const ids = (...list: (number | null)[]) => list.filter((n): n is number => n !== null).sort((x, y) => x - y);
  const allies = ids(picked.a, picked.b);
  const enemies = ids(picked.c, picked.d);
  const all = [...allies, ...enemies];
  const repeated = new Set(all).size !== all.length;
  const key = all.join("-");

  return (
    <>
      {/* Formulario GET normal: funciona sin JavaScript y cada análisis tiene su propia URL. */}
      <form
        key={SLOTS.map((s) => picked[s]).join("-")}
        action={localePath(m.lang, PATH)}
        method="get"
        className="deco-frame mx-auto mt-10 max-w-5xl bg-[linear-gradient(180deg,var(--wine-raised),var(--ox))] px-5 py-10 sm:px-10"
      >
        <div className="grid items-center gap-x-6 gap-y-6 md:grid-cols-[1fr_auto_1fr]">
          {([
            [t.allies, ["a", "b"], "ally"],
            [t.enemies, ["c", "d"], "enemy"],
          ] as const).map(([legend, slots, tone], k) => (
            <fieldset key={legend} className={`min-w-0 ${k === 1 ? "order-3 md:col-start-3" : "order-1"} md:row-start-1`}>
              <legend className="mb-5 w-full text-center text-sm font-semibold uppercase tracking-[0.18em] text-brass">
                {legend}
                {tone === "enemy" && <span className="ml-2 normal-case tracking-normal text-ivory-dim">{t.optional}</span>}
              </legend>
              <div className="flex justify-center gap-3 sm:gap-5">
                {slots.map((s, i) => (
                  <HeroSlotSelect
                    key={s}
                    name={s}
                    label={`${legend}: ${t.hero(i + 1)}`}
                    anyLabel={t.any}
                    heroes={list.map((h) => ({ id: h.id, name: h.name, small: h.small }))}
                    defaultValue={picked[s]}
                    tone={tone}
                  />
                ))}
              </div>
            </fieldset>
          ))}
          <span className="order-2 text-center font-display text-5xl tracking-[0.12em] text-brass md:col-start-2 md:row-start-1 md:pt-4" aria-hidden="true">
            VS
          </span>
        </div>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <button type="submit" className="hero-cta cursor-pointer">
            {t.submit}
          </button>
          {all.length > 0 && (
            <Link href={PATH} className="text-sm text-brass underline">
              {t.reset}
            </Link>
          )}
        </div>
        <p className="mx-auto mt-6 max-w-[60ch] text-center text-sm text-ivory-dim">{t.howTo}</p>
      </form>

      {repeated ? (
        <p role="alert" className="mt-8 text-loss">{t.repeated}</p>
      ) : allies.length === 0 && enemies.length > 0 ? (
        <p role="alert" className="mt-8 text-ivory-dim">{t.needAlly}</p>
      ) : (
        <Suspense key={key} fallback={<LoadingState label={t.loading} className="mt-10" />}>
          {allies.length === 2 ? (
            <Matchup allies={allies} enemies={enemies} heroes={byId} />
          ) : (
            <Ranking allies={allies} enemies={enemies} heroes={byId} />
          )}
        </Suspense>
      )}
    </>
  );
}

type Selection = { allies: number[]; enemies: number[]; heroes: Map<number, Hero> };

/** Sin dúo completo: los mejores dúos, o los mejores compañeros del único héroe elegido. */
async function Ranking({ allies, enemies, heroes }: Selection) {
  const m = await getT();
  const t = m.lanes;
  const hero = allies.length === 1 ? heroes.get(allies[0]) : undefined;
  const duos = await safe(
    getDuos({ allies, enemies, splitEnemies: false, minMatches: hero ? (enemies.length ? MIN_RIVAL : MIN_PARTNER) : MIN_TOP }),
  );
  if (!duos) {
    return (
      <div className="mt-8">
        <Unavailable what={t.what} />
      </div>
    );
  }
  const rows = [...duos].sort((a, b) => b.lead - a.lead).slice(0, 20);
  return (
    <section aria-labelledby="ranking" className="mx-auto mt-14 max-w-5xl">
      <h2 id="ranking" className="hero-heading">{hero ? t.table.partners(hero.name) : t.table.top}</h2>
      <p className="mt-2 max-w-[68ch] text-sm text-ivory-dim">{hero ? t.table.partnersHint : t.table.topHint}</p>
      {rows.length > 0 ? (
        <DuoTable rows={rows} heroes={heroes} column={t.table.duo} pick={(d) => ({ ids: d.heroIds, allies: d.heroIds, enemies })} />
      ) : (
        <p className="mt-6 text-ivory-dim">{t.table.empty}</p>
      )}
    </section>
  );
}

async function Matchup({ allies, enemies, heroes }: Selection) {
  const m = await getT();
  const t = m.lanes;
  const { compact, num, pct } = await getFormat();
  const [summary, curve, rivals] = await Promise.all([
    safe(getDuos({ allies, enemies, splitEnemies: false, minMatches: 1 })),
    safe(getLaneCurve(allies, enemies)),
    enemies.length === 0 ? safe(getDuos({ allies, enemies, splitEnemies: true, minMatches: MIN_RIVAL })) : null,
  ]);
  if (!summary || !curve) {
    return (
      <div className="mt-8">
        <Unavailable what={t.what} />
      </div>
    );
  }
  const duo = summary[0];
  if (!duo) return <p className="mt-10 text-ivory-dim">{t.none}</p>;

  const sorted = rivals ? [...rivals].sort((a, b) => b.lead - a.lead) : [];
  // Con pocos rivales las dos listas no deben repetir filas.
  const half = Math.min(8, Math.floor(sorted.length / 2));
  const pick = (d: Duo) => ({ ids: d.enemyIds, allies, enemies: d.enemyIds });

  return (
    <>
      <section aria-labelledby="cruce" className="mt-12">
        <h2 id="cruce" className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <DuoName ids={allies} heroes={heroes} large />
          <span className="text-sm uppercase tracking-[0.14em] text-ivory-dim">{t.vs}</span>
          {enemies.length > 0 ? (
            <DuoName ids={enemies} heroes={heroes} large />
          ) : (
            <span className="font-display text-xl uppercase tracking-[0.1em] text-ivory">{t.allRivals}</span>
          )}
        </h2>
        <dl className="mt-6 flex flex-wrap gap-x-14 gap-y-4 border-y border-brass-dim/60 py-5">
          <Fact label={t.summary.lead} value={signed(duo.lead, num)} tone={duo.lead >= 0 ? "text-win" : "text-loss"} />
          <Fact label={t.summary.wins} value={pct(duo.winRate)} tone={duo.winRate >= 0.5 ? "text-win" : "text-loss"} />
          <Fact label={t.summary.matches} value={compact(duo.matches)} tone="text-ivory" />
        </dl>
        {duo.matches < SMALL_SAMPLE && <p className="mt-3 text-sm text-ivory-dim">{t.smallSample}</p>}
      </section>

      {curve.length > 0 && <Curve points={curve} />}

      {half > 0 && (
        <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-12 lg:grid-cols-2">
          <section aria-labelledby="mejores">
            <h2 id="mejores" className="hero-heading">{t.table.best}</h2>
            <DuoTable rows={sorted.slice(0, half)} heroes={heroes} column={t.table.rival} pick={pick} />
          </section>
          <section aria-labelledby="peores">
            <h2 id="peores" className="hero-heading">{t.table.worst}</h2>
            <DuoTable rows={sorted.slice(-half).reverse()} heroes={heroes} column={t.table.rival} pick={pick} />
          </section>
        </div>
      )}
    </>
  );
}

function signed(v: number, num: (n: number) => string): string {
  const r = Math.round(v);
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${num(Math.abs(r))}`;
}

function Fact({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[0.12em] text-ivory-dim">{label}</dt>
      <dd className={`text-3xl font-semibold ${tone}`}>{value}</dd>
    </div>
  );
}

/**
 * La curva como vía de ascensor: una planta por minuto y, debajo, una barra que sube si el dúo va por delante
 * y baja si va por detrás. Todas comparten escala.
 */
async function Curve({ points }: { points: LanePoint[] }) {
  const t = (await getT()).lanes.curve;
  const { compact, num } = await getFormat();
  const max = Math.max(500, ...points.map((p) => Math.abs(p.lead)));
  return (
    <section aria-labelledby="curva" className="mt-12">
      <h2 id="curva" className="hero-heading">{t.title}</h2>
      <p className="mt-2 max-w-[68ch] text-sm text-ivory-dim">{t.hint}</p>
      <ol className="floor-track lead-track mt-6">
        {points.map((p) => {
          const min = Math.round(p.time / 60);
          const ahead = p.lead >= 0;
          return (
            <li key={p.time} className="floor-stop" title={`${t.time} ${min} · ${signed(p.lead, num)} · ${compact(p.matches)} ${t.matches.toLowerCase()}`}>
              <span className="floor-no" aria-hidden="true">{min}</span>
              <span className="lead-col" aria-hidden="true">
                <span className="lead-bar" data-side={ahead ? "above" : "below"} style={{ height: `${(Math.abs(p.lead) / max) * 50}%` }} />
              </span>
              <span className={`text-xs font-bold ${ahead ? "text-win" : "text-loss"}`}>{signed(p.lead, num)}</span>
              <span className="sr-only">{`${t.time} ${min}: ${signed(p.lead, num)} (${compact(p.matches)} ${t.matches.toLowerCase()})`}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ivory-dim">
        <span className="flex items-center gap-2"><span className="h-3 w-3 bg-win" aria-hidden="true" />{t.ahead}</span>
        <span className="flex items-center gap-2"><span className="h-3 w-3 bg-loss" aria-hidden="true" />{t.behind}</span>
      </p>
    </section>
  );
}

function DuoName({ ids, heroes, large }: { ids: number[]; heroes: Map<number, Hero>; large?: boolean }) {
  return (
    <span className={large ? "flex flex-wrap gap-x-5 gap-y-2" : "grid gap-1"}>
      {ids.map((id) => {
        const h = heroes.get(id);
        return (
          <span key={id} className="flex items-center gap-2">
            <span className={`relative block shrink-0 overflow-hidden rounded-full border border-brass-dim bg-ox-deep ${large ? "size-12" : "size-7"}`}>
              {h?.small && <Image src={h.small} alt="" fill sizes={large ? "48px" : "28px"} className="object-cover object-top" />}
            </span>
            <span className={large ? "font-display text-xl uppercase tracking-[0.1em] text-brass" : "text-sm font-semibold"}>
              {h?.name ?? id}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** Dúos como llaveros: los dos retratos, la placa con la ventaja de almas y debajo victorias y partidas. */
async function DuoTable({
  rows,
  heroes,
  pick,
}: {
  rows: Duo[];
  heroes: Map<number, Hero>;
  column?: string;
  /** Qué dúo se muestra en cada llavero y qué selección abre al pulsarlo. */
  pick: (d: Duo) => { ids: number[]; allies: number[]; enemies: number[] };
}) {
  const l = (await getT()).lanes;
  const t = l.table;
  const { compact, num, pct } = await getFormat();
  return (
    <>
      <p className="mt-3 text-sm text-ivory-dim">
        {t.plaqueIs}{" "}
        <Term tip={l.leadTip} className="text-brass">
          {t.lead}
        </Term>
      </p>
      <ol className="keyboard mt-5">
        {rows.map((d, i) => {
          const row = pick(d);
          const query = new URLSearchParams();
          [...row.allies.map((id, k) => [SLOTS[k], id] as const), ...row.enemies.map((id, k) => [SLOTS[k + 2], id] as const)].forEach(
            ([slot, id]) => query.set(slot, String(id)),
          );
          const names = row.ids.map((id) => heroes.get(id)?.name ?? String(id));
          return (
            <li key={row.ids.join("-")}>
              <Link href={`${PATH}?${query}`} prefetch={false} className="keytag h-full">
                <span className="keytag-no" aria-hidden="true">{i + 1}</span>
                <span className="keytag-art">
                  <span className="flex -space-x-4">
                    {row.ids.map((id) => {
                      const h = heroes.get(id);
                      return (
                        <span key={id} className="relative block size-16 overflow-hidden rounded-full border-2 border-brass bg-ox-deep shadow-[0_6px_12px_-4px_rgb(0_0_0/0.8)]">
                          {h?.small && <Image src={h.small} alt="" fill sizes="64px" className="object-cover object-top" />}
                        </span>
                      );
                    })}
                  </span>
                </span>
                <span className="keytag-body">
                  <span className="keytag-title text-sm">{names.join(" + ")}</span>
                  <span className="keytag-text">{t.winsMatches(pct(d.winRate), compact(d.matches))}</span>
                  <span className="keytag-foot">
                    <span className="plaque" data-tone={d.lead >= 0 ? "win" : "loss"}>{t.leadTag(signed(d.lead, num))}</span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}
