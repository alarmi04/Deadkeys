import Image from "next/image";
import Link from "@/components/Link";
import { BookIcon } from "@/components/Icons";
import { getT } from "@/i18n/server";
import type { GameMap, Hero, HeroStat, Item, Rank } from "@/lib/api";

/**
 * «¿Por dónde empiezo?»: cuatro preguntas de quien llega nuevo, cada una con arte real del juego
 * (los héroes que más ganan, objetos de la tienda, insignias de rango, el minimapa) y su página de respuesta.
 */
export async function StartGuide({
  stats,
  heroById,
  items,
  ranks,
  map,
}: {
  stats: HeroStat[] | null;
  heroById: Map<number, Hero>;
  items: Item[] | null;
  ranks: Rank[] | null;
  map: GameMap | null;
}) {
  const t = (await getT()).home.guide;

  const topHeroes = (stats ?? [])
    .map((s) => heroById.get(s.heroId))
    .filter((h): h is Hero => !!h?.small)
    .slice(0, 3);

  // Un objeto caro de cada tipo: su arte es el más vistoso y enseña los tres colores de la tienda.
  const shopItems = (["weapon", "vitality", "spirit"] as const)
    .map((slot) => (items ?? []).find((i) => i.type === "upgrade" && i.inShop && i.slot === slot && i.tier === 4 && i.image))
    .filter((i): i is Item => !!i);

  // De la primera insignia a la última: la escalera de rangos en tres pasos.
  const sorted = (ranks ?? []).filter((r) => r.tier > 0).sort((a, b) => a.tier - b.tier);
  const badges = [sorted[0], sorted[Math.floor(sorted.length / 2)], sorted.at(-1)]
    .map((r) => r && (r.images.large_webp ?? r.images.large))
    .filter((src): src is string => !!src);

  const doors = [
    {
      href: "/herramientas/tierlist",
      ...t.hero,
      visual:
        topHeroes.length > 0 ? (
          <span className="flex -space-x-3">
            {topHeroes.map((h) => (
              <span key={h.id} className="relative block size-14 overflow-hidden rounded-full border-2 border-win bg-ox-deep">
                <Image src={h.small} alt="" fill sizes="56px" className="object-cover object-top" />
              </span>
            ))}
          </span>
        ) : null,
    },
    {
      href: "/builds",
      ...t.items,
      visual:
        shopItems.length > 0 ? (
          <span className="flex gap-1.5">
            {shopItems.map((i) => (
              <span
                key={i.id}
                className="grid size-14 place-items-center border"
                style={{ background: `color-mix(in srgb, var(--slot-${i.slot}) 22%, var(--ox-deep))`, borderColor: `var(--slot-${i.slot})` }}
              >
                <Image src={i.image} alt="" width={44} height={44} className="size-11 object-contain" />
              </span>
            ))}
          </span>
        ) : null,
    },
    {
      href: "/tracker",
      ...t.player,
      visual:
        badges.length > 0 ? (
          <span className="flex items-end gap-1">
            {badges.map((src, i) => (
              <Image key={src} src={src} alt="" width={56} height={56} className="object-contain" style={{ width: 36 + i * 10, height: 36 + i * 10 }} />
            ))}
          </span>
        ) : null,
    },
    {
      href: "/herramientas/mapa",
      ...t.map,
      visual: map?.image ? (
        // El minimapa es una silueta gris sobre transparente: como máscara pintada en latón se lee sobre el fondo oscuro.
        <span
          className="block size-16 bg-brass transition-colors duration-300 group-hover:bg-ivory"
          style={{ mask: `url("${map.image}") center / contain no-repeat`, WebkitMask: `url("${map.image}") center / contain no-repeat` }}
        />
      ) : null,
    },
  ];

  return (
    <section aria-labelledby="empezar" className="mt-16">
      <h2 id="empezar" className="section-title">
        <BookIcon />
        {t.title}
      </h2>
      <p className="mt-3 max-w-[72ch] text-ivory-dim">{t.intro}</p>
      <ul className="mt-6 grid gap-px border border-brass-dim bg-brass-dim/60 sm:grid-cols-2 lg:grid-cols-4">
        {doors.map((d) => (
          <li key={d.href} className="bg-ox-deep">
            <Link
              href={d.href}
              className="group flex h-full flex-col gap-3 px-5 pb-5 pt-6 no-underline transition-colors duration-300 hover:bg-wine/45"
            >
              <span className="flex h-16 items-end" aria-hidden="true">
                {d.visual}
              </span>
              <span className="mt-2 text-[1.3rem] font-bold leading-tight text-ivory transition-colors group-hover:text-brass">{d.q}</span>
              <span className="text-sm text-ivory-dim">{d.a}</span>
              <span className="mt-auto flex items-center gap-2 pt-2 text-xs font-semibold uppercase tracking-[0.16em] text-brass">
                {d.go}
                <svg width="18" height="10" viewBox="0 0 22 12" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">
                  <path d="M0 6h20M15 1l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
