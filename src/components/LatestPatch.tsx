import Link from "@/components/Link";
import { HeroIcon } from "@/components/HeroIcon";
import { ScrollIcon } from "@/components/Icons";
import { VERDICT_TONE } from "@/components/PatchHeroes";
import { patchDates, patchName } from "@/components/PatchView";
import { Unavailable } from "@/components/Unavailable";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import type { Hero, LatestPatch as Latest } from "@/lib/api";
import { heroAnchor, type Verdict } from "@/lib/patch-notes";

/** Las correcciones de errores no son balance: en la portada solo cuentan buffs, nerfs y ajustes. */
const SHOWN: Verdict[] = ["buff", "nerf", "change"];

/** Portada: qué héroes buffea, nerfea y ajusta el último parche. Cada cara abre su detalle en /parches. */
export function LatestPatch({
  patch,
  heroes,
  lang,
  t,
  tp,
}: {
  patch: Latest | null;
  heroes: Map<number, Hero>;
  lang: Locale;
  t: Messages["home"];
  tp: Messages["patches"]["heroes"];
}) {
  const d = patchDates(lang);
  const name = patch && patchName(patch, lang);
  const rows = patch
    ? SHOWN.map((v) => ({
        verdict: v,
        heroes: patch.heroes
          .filter((h) => h.verdict === v)
          .map((h) => ({ id: h.heroId, hero: heroes.get(h.heroId) }))
          .sort((a, b) => (a.hero?.name ?? "").localeCompare(b.hero?.name ?? "")),
      })).filter((r) => r.heroes.length > 0)
    : [];

  return (
    <section aria-labelledby="ultimo-parche" className="border border-brass-dim bg-ox-deep px-5 py-6 sm:px-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id="ultimo-parche" className="section-title flex-1"><ScrollIcon />{t.latestPatch}</h2>
        <Link href="/parches" className="text-sm font-semibold uppercase tracking-[0.14em] text-brass">
          {t.seePatch}
        </Link>
      </div>
      {patch && name ? (
        <>
          <p className="mt-2 text-sm text-ivory-dim">
            <time dateTime={patch.date}>{d.long(patch.date)}</time>
            <span aria-hidden="true"> · </span>
            <span lang={name.lang}>{name.text}</span>
          </p>
          <dl className="mt-6 space-y-5">
            {rows.map((r) => (
              <div key={r.verdict} className="grid items-start gap-x-6 gap-y-2 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
                <dt className={`flex items-baseline gap-2 pt-2 text-sm font-semibold uppercase tracking-[0.14em] ${VERDICT_TONE[r.verdict]}`}>
                  {tp.groups[r.verdict]}
                  <span className="font-normal tabular-nums text-ivory-dim">{r.heroes.length}</span>
                </dt>
                <dd>
                  <ul className="flex flex-wrap gap-1.5">
                    {r.heroes.map((h) => (
                      <li key={h.id}>
                        <Link
                          href={`/parches#${heroAnchor(h.id)}`}
                          prefetch={false}
                          aria-label={h.hero?.name ?? `#${h.id}`}
                          className="block border border-brass-dim transition-colors hover:border-brass focus-visible:border-brass"
                        >
                          <HeroIcon hero={h.hero} size={40} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <div className="mt-6">
          <Unavailable what={t.latestPatchWhat} />
        </div>
      )}
    </section>
  );
}
