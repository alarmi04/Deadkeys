import Link from "@/components/Link";
import { PatchHeroes, groupHeroes } from "@/components/PatchHeroes";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import type { Hero, Patch, PatchSummary } from "@/lib/api";

type T = Messages["patches"];

const INTL: Record<Locale, string> = { es: "es-ES", en: "en-US" };

/** Fechas en UTC: las de los parches son de un día concreto, a mediodía UTC. */
export function patchDates(lang: Locale) {
  const long = new Intl.DateTimeFormat(INTL[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const short = new Intl.DateTimeFormat(INTL[lang], { day: "numeric", month: "short", timeZone: "UTC" });
  return {
    long: (iso: string) => long.format(new Date(iso)),
    short: (iso: string) => short.format(new Date(iso)),
    year: (iso: string) => new Date(iso).getUTCFullYear(),
  };
}

/** Nombres genéricos de Valve, para los parches que aún no tienen título en español. */
const NAMES_ES: Record<string, string> = {
  "minor update": "Actualización menor",
  "gameplay update": "Actualización de jugabilidad",
  update: "Actualización",
};

/**
 * Nombre de un parche sin la fecha, que ya se muestra aparte («Minor Update - 11-26-2026» → «Minor Update»),
 * y el idioma en el que queda si no es el de la página.
 */
export function patchName(p: { title: string; titleEs?: string }, lang: Locale): { text: string; lang?: "en" } {
  const en = p.title.replace(/\s*-?\s*\b\d{2}-\d{2}-\d{4}\b\s*-?\s*/, " ").trim();
  if (lang === "en") return { text: en };
  const es = p.titleEs?.replace(/\s*(-|\bdel?)?\s*\b\d{1,2} de \p{L}+ de \d{4}/u, "").trim();
  const text = es || NAMES_ES[en.toLowerCase()];
  return text ? { text } : { text: en, lang: "en" };
}

/** Ruta de un parche: el más reciente vive en /parches. */
export const patchHref = (id: string, latestId: string | undefined) => (id === latestId ? "/parches" : `/parches/${id}`);

function External() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M6 3H3v10h10v-3M9 3h4v4M13 3 7.5 8.5" />
    </svg>
  );
}

function Arrow({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="22" height="12" viewBox="0 0 22 12" aria-hidden="true" className={dir === "left" ? "rotate-180" : undefined}>
      <path d="M0 6h20M15 1l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** Buffeados y nerfeados de un parche, en cifras con color y en texto para lectores de pantalla. */
function Tally({ p, t, plain }: { p: PatchSummary; t: T; plain?: boolean }) {
  return (
    <span className="flex gap-2.5 text-sm tabular-nums">
      <span className={plain ? undefined : "text-win"}>
        <span aria-hidden="true">+{p.tally.buff}</span>
        <span className="sr-only">, {t.buffs(p.tally.buff)}</span>
      </span>
      <span className={plain ? undefined : "text-loss"}>
        <span aria-hidden="true">−{p.tally.nerf}</span>
        <span className="sr-only">, {t.nerfs(p.tally.nerf)}</span>
      </span>
    </span>
  );
}

/** Todos los parches por año, en una ventana. Sin prefetch: serían decenas de peticiones. */
function Picker({ id, index, current, t, lang }: { id: string; index: PatchSummary[]; current: string; t: T; lang: Locale }) {
  const d = patchDates(lang);
  const latestId = index[0]?.id;
  const years = [...new Set(index.map((p) => d.year(p.date)))];
  return (
    <div id={id} popover="auto" aria-label={t.list} className="patch-picker border border-brass bg-ox-deep p-0 text-ivory">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-brass-dim bg-ox-deep px-5 py-3">
        <p className="font-display text-xl uppercase tracking-[0.14em] text-brass">{t.list}</p>
        <button type="button" popoverTarget={id} popoverTargetAction="hide" className="cursor-pointer text-sm text-ivory-dim hover:text-ivory">
          {t.close}
        </button>
      </div>
      <div className="space-y-6 px-5 pt-4 pb-6">
        {years.map((year) => (
          <section key={year} aria-label={String(year)}>
            <h3 className="font-display text-lg tracking-[0.14em] text-brass">{year}</h3>
            <ol className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2">
              {index
                .filter((p) => d.year(p.date) === year)
                .map((p) => {
                  const active = p.id === current;
                  const name = patchName(p, lang);
                  return (
                    <li key={p.id}>
                      <Link
                        href={patchHref(p.id, latestId)}
                        prefetch={false}
                        aria-current={active ? "page" : undefined}
                        className={`flex h-full flex-col gap-1 border px-3 py-2.5 no-underline transition-colors ${
                          active ? "border-brass bg-brass text-ox-deep" : "border-brass-dim/60 text-ivory hover:border-brass hover:bg-wine"
                        }`}
                      >
                        <time dateTime={p.date} className="text-base font-semibold">{d.short(p.date)}</time>
                        <Tally p={p} t={t} plain={active} />
                        <span lang={name.lang} className={`text-xs leading-snug ${active ? "" : "text-ivory-dim"}`}>
                          {name.text}
                        </span>
                      </Link>
                    </li>
                  );
                })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Flecha al parche vecino; sin vecino queda apagada, para que la barra no cambie de forma. */
function Step({ to, dir, label, latestId, lang }: { to: PatchSummary | undefined; dir: "left" | "right"; label: string; latestId?: string; lang: Locale }) {
  const d = patchDates(lang);
  const box = `flex min-w-14 items-center gap-3 px-4 sm:min-w-44 ${dir === "right" ? "flex-row-reverse text-right" : ""}`;
  if (!to) {
    return (
      <span aria-hidden="true" className={`${box} justify-start text-brass-dim opacity-50`}>
        <Arrow dir={dir} />
      </span>
    );
  }
  return (
    <Link
      href={patchHref(to.id, latestId)}
      prefetch={false}
      aria-label={`${label}: ${d.long(to.date)}`}
      className={`${box} text-brass no-underline transition-colors hover:bg-wine hover:text-ivory`}
    >
      <Arrow dir={dir} />
      <span className="hidden flex-col sm:flex">
        <span className="text-xs uppercase tracking-[0.12em]">{label}</span>
        <time dateTime={to.date} className="text-ivory">{d.short(to.date)}</time>
      </span>
    </Link>
  );
}

/** Página de un parche: barra para moverse entre parches y los héroes que cambia. */
export function PatchView({
  index,
  patch,
  heroes,
  names,
  t,
  lang,
}: {
  index: PatchSummary[];
  patch: Patch;
  heroes: Hero[];
  names: Record<number, string>;
  t: T;
  lang: Locale;
}) {
  const d = patchDates(lang);
  const byId = new Map(heroes.map((h) => [h.id, h]));
  const groups = groupHeroes(patch.heroes, byId);
  const pos = index.findIndex((p) => p.id === patch.id);
  const newer = pos > 0 ? index[pos - 1] : undefined;
  const older = pos >= 0 ? index[pos + 1] : undefined;
  const latestId = index[0]?.id;
  const name = patchName(patch, lang);
  const changes = patch.heroes.flatMap((h) => h.changes);
  const missing = lang === "es" ? changes.filter((c) => !c.es).length : 0;
  // La clave cierra la ventana y limpia el héroe elegido al pasar de un parche a otro.
  const pickerId = `parches-${patch.id}`;

  return (
    <article key={patch.id} aria-labelledby="patch-date" className="mt-8">
      <div className="flex items-stretch border-y border-brass-dim bg-ox-deep">
        <Step to={older} dir="left" label={t.older} latestId={latestId} lang={lang} />
        <div className="flex min-w-0 flex-1 flex-col items-center border-x border-brass-dim px-3 py-4 text-center">
          <h2
            id="patch-date"
            className="font-display text-[clamp(1.4rem,0.9rem+2.2vw,2.4rem)] leading-[1.15] tracking-[0.08em] text-ivory"
          >
            <time dateTime={patch.date}>{d.long(patch.date)}</time>
          </h2>
          <p lang={name.lang} className="mt-1 text-sm text-ivory-dim">{name.text}</p>
          <button
            type="button"
            popoverTarget={pickerId}
            className="mt-3 inline-flex cursor-pointer items-center gap-2 border border-brass px-4 py-1.5 text-sm text-brass transition-colors hover:bg-brass hover:text-ox-deep"
          >
            {t.pick}
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="m4 6 4 4 4-4" />
            </svg>
          </button>
        </div>
        <Step to={newer} dir="right" label={t.newer} latestId={latestId} lang={lang} />
      </div>
      <Picker id={pickerId} index={index} current={patch.id} t={t} lang={lang} />

      <p className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-sm text-ivory-dim">
        <span>{t.heroes.summary(patch.heroes.length)}</span>
        <a
          href={patch.link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-brass hover:text-ivory"
        >
          {t.fullNotes}
          <External />
          <span className="sr-only">{t.newTab}</span>
        </a>
      </p>
      {missing > 0 && (
        <p className="mt-3 border border-brass-dim bg-wine/60 px-4 py-3 text-sm text-ivory">
          {missing === changes.length ? t.untranslated : t.partial}
        </p>
      )}

      <div className="mt-8">
        <PatchHeroes groups={groups} names={names} t={t.heroes} lang={lang} />
      </div>
    </article>
  );
}
