import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getMessages, getT } from "@/i18n/server";
import { getFormat } from "@/i18n/server-format";
import { pageMeta } from "@/lib/seo";
import Link from "@/components/Link";
import { HeroIcon } from "@/components/HeroIcon";
import { PageHeader } from "@/components/PageHeader";
import { Unavailable } from "@/components/Unavailable";
import { getActiveMatches, getHeroes, safe } from "@/lib/api";

export async function generateMetadata({ params }: PageProps<"/[lang]/directo">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getMessages(lang).matches.live;
  return pageMeta({ lang, path: "/directo", title: t.metaTitle, description: t.metaDesc });
}

export default async function LivePage() {
  const m = await getT();
  const t = m.matches.live;
  const { duration, souls } = await getFormat();
  const [heroes, active] = await Promise.all([safe(getHeroes()), safe(getActiveMatches(30))]);
  const byId = new Map((heroes ?? []).map((h) => [h.id, h]));

  return (
    <main className="mx-auto max-w-[1320px] px-4 pb-8 sm:px-8">
      <PageHeader title={t.title} intro={t.intro} />
      {!active ? (
        <div className="mt-8">
          <Unavailable what={t.what} />
        </div>
      ) : active.matches.length === 0 ? (
        <p className="mt-8 text-ivory-dim">{t.none}</p>
      ) : (
        <ul className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {active.matches.map((match) => {
            const [a, b] = match.netWorth;
            const share = a + b > 0 ? (a / (a + b)) * 100 : 50;
            return (
              <li key={match.matchId}>
                <Link href={`/directo/${match.matchId}`} className="live-card">
                  <span className="flex items-center justify-between gap-3">
                    <span className="plaque" data-tone={match.ranked ? undefined : "ghost"}>
                      {match.ranked ? t.ranked : (match.mode ?? t.otherMode)}
                    </span>
                    {match.elapsed !== null && (
                      <span className="font-display text-2xl font-bold leading-none text-ivory">{duration(match.elapsed)}</span>
                    )}
                  </span>
                  {([0, 1] as const).map((side) => (
                    <span key={side} className="live-team" data-side={side === 0 ? "amber" : "sapphire"}>
                      {match.teams[side].map((p, i) => (
                        <HeroIcon key={`${p.accountId}-${i}`} hero={byId.get(p.heroId)} size={40} />
                      ))}
                    </span>
                  ))}
                  <span className="block">
                    <span className="live-bar" aria-hidden="true">
                      <span style={{ width: `${share}%` }} />
                    </span>
                    <span className="mt-1.5 flex justify-between text-sm font-semibold">
                      <span className="text-pa">{souls(a)}</span>
                      <span className="text-pb">{souls(b)}</span>
                    </span>
                  </span>
                  <span className="mt-auto flex flex-wrap justify-between gap-x-4 border-t border-brass-dim/50 pt-2.5 text-xs uppercase tracking-[0.1em] text-ivory-dim">
                    <span>
                      {match.region ? m.common.regions[match.region] : "—"} · #{match.matchId}
                    </span>
                    <span>{t.spectators(match.spectators)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
