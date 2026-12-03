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
  id: "2026-12-03",
  date: "2026-12-03",
  items: [
    {
      icon: "users",
      href: "/heroes",
      es: { title: "Build recomendada", text: "Cada héroe muestra su build más jugada, fase a fase." },
      en: { title: "Recommended build", text: "Each hero shows its most played build, phase by phase." },
    },
    {
      icon: "trophy",
      href: "/builds",
      es: { title: "Podio de builds", text: "Las tres builds más jugadas de la semana con cualquier héroe, arriba del todo." },
      en: { title: "Builds podium", text: "The three most played builds of the week on any hero, right at the top." },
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
