import Image from "next/image";
import { CopyCode } from "@/components/CopyCode";
import Link from "@/components/Link";
import { Unavailable } from "@/components/Unavailable";
import { type Item, getBuildStats, getBuilds, getPlayerNames, safe } from "@/lib/api";
import { getT } from "@/i18n/server";
import { getFormat } from "@/i18n/server-format";

const SLOT_VAR: Record<string, string> = {
  weapon: "var(--slot-weapon)",
  vitality: "var(--slot-vitality)",
  spirit: "var(--slot-spirit)",
};

/**
 * La build recomendada del héroe (la más jugada en 7 días), desglosada por las fases que definió su autor.
 * Para comparar y filtrar está /builds. Cada build es una subpetición, así que solo se piden las primeras
 * por si el detalle de la más jugada falla.
 */
export async function HeroBuilds({ hero, items }: { hero: { id: number; name: string }; items: Item[] | null }) {
  const m = await getT();
  const t = m.builds;
  const th = m.heroes.detail;
  const { compact, pct } = await getFormat();
  const stats = await safe(getBuildStats(hero.id));
  if (!stats) {
    return (
      <div className="mt-6">
        <Unavailable what={t.what} />
      </div>
    );
  }

  const top = stats.builds.slice(0, 3);
  const details = await getBuilds(top.map((b) => b.buildId));
  const stat = top.find((b) => details.has(b.buildId));
  const detail = stat && details.get(stat.buildId);
  const more = (
    <Link
      href={`/builds?heroe=${hero.id}`}
      className="inline-block border border-brass px-4 py-2 text-sm font-bold tracking-[0.12em] text-brass uppercase no-underline transition-colors hover:bg-brass hover:text-ox-deep"
    >
      {th.moreBuilds}
    </Link>
  );
  if (!stat || !detail) {
    return (
      <div className="mt-6">
        {top.length === 0 ? (
          <p className="max-w-[64ch] text-ivory-dim">{t.heroBuildsNone(hero.name)}</p>
        ) : (
          <Unavailable what={t.what} />
        )}
        <p className="mt-4">{more}</p>
      </div>
    );
  }

  const author = (await safe(getPlayerNames([detail.authorId])))?.[detail.authorId];
  const itemById = new Map((items ?? []).map((i) => [i.id, i]));

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-y border-brass-dim py-4">
        <div className="min-w-0">
          <h3 className="text-xl font-semibold break-words text-ivory">{detail.name || t.browser.buildN(stat.buildId)}</h3>
          <p className="text-sm text-ivory-dim">
            {author && `${t.browser.by.replace(/^\s*·\s*/, "")}${author} · `}
            <span className={stat.winRate >= 0.5 ? "text-win" : "text-loss"}>{pct(stat.winRate)}</span>{" "}
            {t.browser.winsSuffix} · {t.browser.matchCount(compact(stat.matches), stat.matches === 1)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <CopyCode code={String(stat.buildId)} />
          {more}
        </div>
      </div>

      <ol>
        {detail.sections.map((s, i) => (
          <li
            key={i}
            className="grid gap-x-8 gap-y-3 border-b border-brass-dim/40 py-5 md:grid-cols-[12rem_minmax(0,1fr)]"
          >
            <div className="flex items-baseline gap-3">
              <span className="text-2xl leading-none font-bold text-brass" aria-hidden="true">
                {i + 1}
              </span>
              <div className="min-w-0">
                <h4 className="font-bold break-words text-ivory">{s.name || t.browser.section(i + 1)}</h4>
                {s.optional && <p className="text-xs text-ivory-dim">{t.browser.optional}</p>}
              </div>
            </div>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-x-2 gap-y-4">
              {s.items.map((it, j) => {
                const item = itemById.get(it.itemId);
                const color = (item?.slot && SLOT_VAR[item.slot]) || "var(--brass-dim)";
                const body = (
                  <>
                    <span
                      className="grid size-14 place-items-center border transition-[filter] group-hover:brightness-125"
                      style={{
                        borderColor: `color-mix(in oklab, ${color} 70%, transparent)`,
                        background: `color-mix(in oklab, ${color} 24%, var(--ox-deep))`,
                      }}
                    >
                      {item?.image && <Image src={item.image} alt="" width={40} height={40} className="size-10 object-contain" />}
                    </span>
                    <span className="text-xs leading-snug break-words text-ivory-dim group-hover:text-ivory">
                      {item?.name ?? t.browser.unknownItem}
                    </span>
                  </>
                );
                const cls = "group flex flex-col items-center gap-1.5 text-center no-underline";
                return (
                  <li key={`${it.itemId}-${j}`} title={it.annotation || undefined}>
                    {item?.inShop ? (
                      <Link href={`/objetos/${it.itemId}`} prefetch={false} className={cls}>
                        {body}
                      </Link>
                    ) : (
                      <span className={cls}>{body}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
