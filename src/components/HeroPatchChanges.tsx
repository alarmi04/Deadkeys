import Link from "@/components/Link";
import { ChangeList, Counts, VERDICT_TONE } from "@/components/PatchHeroes";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import type { HeroPatch } from "@/lib/api";
import { makeFormat } from "@/lib/format";
import { countChanges, verdict } from "@/lib/patch-notes";

type Props = {
  name: string;
  history: { since: string | null; patches: HeroPatch[] };
  lang: Locale;
  t: Messages["heroes"]["detail"]["changes"];
  tp: Messages["patches"]["heroes"];
};

/** Parches que tocan a este héroe, con cada cambio etiquetado. */
export function HeroPatchChanges({ name, history, lang, t, tp }: Props) {
  const { date } = makeFormat(lang);
  const year = new Intl.DateTimeFormat(lang === "es" ? "es-ES" : "en-US", { year: "numeric", timeZone: "UTC" });
  const entries = history.patches.map((p) => {
    const counts = countChanges(p.changes);
    return { p, counts, verdict: verdict(counts) };
  });
  const sinceLabel = history.since ? `${date(history.since)} ${year.format(new Date(history.since))}` : "";

  return (
    <section aria-labelledby="cambios-balance">
      <h2 id="cambios-balance" className="hero-heading">{t.title}</h2>
      <p className="mt-2 max-w-[64ch] text-sm text-ivory-dim">{t.hint(name, sinceLabel)}</p>
      {entries.length > 0 ? (
        <ol className="mt-8 space-y-10">
          {entries.map((e) => (
            <li key={e.p.id} className="border-t border-brass-dim/40 pt-4">
              <article>
                <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <Link
                    href={`/parches/${e.p.id}`}
                    prefetch={false}
                    className="text-lg text-ivory no-underline hover:text-brass hover:underline"
                  >
                    <time dateTime={e.p.date}>{date(e.p.date)} {year.format(new Date(e.p.date))}</time>
                  </Link>
                  <span className={`text-sm font-semibold uppercase tracking-[0.12em] ${VERDICT_TONE[e.verdict]}`}>
                    {t.verdict[e.verdict]}
                  </span>
                  <Counts c={e.counts} t={tp} />
                </header>
                <div className="mt-3">
                  <ChangeList changes={e.p.changes} t={tp} lang={lang} />
                </div>
              </article>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-6 text-ivory-dim">{t.none(name, sinceLabel)}</p>
      )}
      <Link href="/parches" className="mt-8 inline-block text-sm text-brass hover:text-ivory">
        {t.allPatches}
      </Link>
    </section>
  );
}
