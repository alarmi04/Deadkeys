import type { IconName } from "@/components/Icons";
import type { Locale } from "@/i18n/config";

/*
 * Novedades de la web: se ven en la portada y, tras cada actualización, en un modal que se abre solo una vez.
 *
 * Al publicar una actualización:
 *   1. Sustituye `items` por lo nuevo (pocas entradas y frases cortas, en los dos idiomas).
 *   2. Pon la fecha en `date`.
 *   3. Cambia `id`. Es lo que hace que el modal vuelva a abrirse; si solo corriges una errata, no lo toques.
 */
type Text = { title: string; text: string };
type Item = { icon: IconName; href: string } & Record<Locale, Text>;

const RELEASE: { id: string; date: string; items: Item[] } = {
  id: "2026-11-28",
  date: "2026-11-28",
  items: [
    {
      icon: "hammer",
      href: "/builds",
      es: { title: "Builds por rango", text: "Filtra las builds por el rango de quien las creó." },
      en: { title: "Builds by rank", text: "Filter builds by the rank of the player who made them." },
    },
    {
      icon: "user",
      href: "/tracker",
      es: { title: "Perfiles de jugador", text: "Mira de un vistazo la racha de las últimas partidas." },
      en: { title: "Player profiles", text: "See your recent match form at a glance." },
    },
    {
      icon: "swords",
      href: "/herramientas/lineas",
      es: { title: "Líneas", text: "Dúo contra dúo: ventaja de almas minuto a minuto, mejores compañeros y rivales más difíciles." },
      en: { title: "Lanes", text: "Duo vs duo: soul lead minute by minute, best partners and hardest opponents." },
    },
    {
      icon: "target",
      href: "/herramientas/mira",
      es: { title: "Editor de miras", text: "Diseña tu mira y copia el código para importarla en el juego." },
      en: { title: "Crosshair editor", text: "Design your crosshair and copy the code to import it in game." },
    },
    {
      icon: "clock",
      href: "/herramientas/plan",
      es: { title: "Plan de partida", text: "Cuándo aparecen la jungla, las cajas y los buffs, y cuándo se toman los objetivos." },
      en: { title: "Game plan", text: "When jungle camps, crates and buffs spawn, and when objectives fall." },
    },
    {
      icon: "users",
      href: "/heroes",
      es: { title: "Fichas de héroe renovadas", text: "Resumen en pocas palabras, orden de habilidades y cambios de balance, en pestañas." },
      en: { title: "New hero pages", text: "A plain-words summary, ability order and balance changes, organised in tabs." },
    },
    {
      icon: "scroll",
      href: "/parches",
      es: { title: "Parches", text: "Qué héroes se buffean y nerfean en cada parche, también en los anteriores." },
      en: { title: "Patches", text: "Which heroes get buffed or nerfed in each patch, including past ones." },
    },
  ],
};

export type News = { id: string; date: string; dateLabel: string; items: ({ icon: IconName; href: string } & Text)[] };

export function latestNews(lang: Locale): News {
  const format = new Intl.DateTimeFormat(lang === "es" ? "es-ES" : "en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return {
    id: RELEASE.id,
    date: RELEASE.date,
    dateLabel: format.format(new Date(`${RELEASE.date}T12:00:00Z`)),
    items: RELEASE.items.map((item) => ({ icon: item.icon, href: item.href, ...item[lang] })),
  };
}
