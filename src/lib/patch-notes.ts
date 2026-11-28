/**
 * Extrae de las notas de parche de Steam los cambios por héroe y los clasifica en buff, nerf,
 * ajuste o corrección. Valve escribe una línea por cambio: «- Héroe: Habilidad - texto» o
 * «- Héroe: texto». La clasificación es heurística (verbos y estadísticas), no la da Valve.
 */

export type HeroChangeKind = "buff" | "nerf" | "change" | "fix";

export type HeroChange = {
  kind: HeroChangeKind;
  /** Habilidad afectada, o null si el cambio es del héroe en general (vida, munición…). */
  ability: string | null;
  /** Texto original de Valve (en inglés), sin el héroe ni la habilidad. */
  text: string;
  /** Traducción oficial al español, si Valve ya la ha publicado. */
  es?: string;
  abilityEs?: string;
};

export type PatchHero = { heroId: number; changes: HeroChange[] };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Etiquetas BBCode de las noticias de Steam: las de bloque cortan línea, el resto se quita. */
const BB_BLOCK = /\[\/?(p|list|olist|\*|h[1-6]|hr|br|table|tr|quote)\]/gi;
const BB_INLINE = /\[\/?(b|i|u|s|strike|spoiler|noparse|code|td|th|img|url(=[^\]]*)?|previewyoutube(=[^\]]*)?)\]/gi;

/** HTML o BBCode de Steam → líneas de texto sin viñeta. Valve escapa los corchetes literales como `\[`. */
function lines(html: string): string[] {
  return html
    .replace(BB_BLOCK, "\n")
    .replace(BB_INLINE, "")
    .replace(/\\([[\]])/g, "$1")
    .replace(/<\/(p|li|div|h\d)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#\d+|\w+);/g, (m, e: string) =>
      e.startsWith("#") ? String.fromCodePoint(Number(e.slice(1))) : (ENTITIES[e] ?? m),
    )
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim().replace(/^[-•*]\s*/, ""))
    .filter(Boolean);
}

/** Estadísticas en las que bajar es mejor (enfriamiento, coste, tiempos de lanzamiento…). */
const LOWER_IS_BETTER =
  /cooldown(?! reduction| refund)|\bcost\b|\btimes?\b|\btimers?\b|delay|wind-?up|cycle|spread|recoil|self[- ]damage|damage taken/i;
const UP = /\b(increased?|increases|raised|improved|faster|longer|higher)\b|\d[\d.]*\s*(%|s|m)?\s+more\b/i;
const DOWN = /\b(reduced?|reduces|decreased?|decreases|lowered|slower|shorter|lower)\b|\bless time\b|\d[\d.]*\s*(%|s|m)?\s+less\b/i;

export function classifyChange(text: string): HeroChangeKind {
  if (/^fixed\b/i.test(text)) return "fix";
  if (/changed from|swapped/i.test(text)) return "change";
  if (/\bnerf\b/i.test(text) && /\bbuff\b/i.test(text)) return "change";
  // Las mejoras T1-T3 son bonificaciones: «now also» añade algo a la mejora.
  if (/\bnow also\b/i.test(text)) return "buff";
  const s = text.replace(/\bno longer\b/gi, "");
  const up = UP.test(s);
  const down = DOWN.test(s);
  if (up === down) return "change";
  let dir = up ? 1 : -1;
  // En las mejoras (T1, T2, T3) el valor es siempre una bonificación: subirla es un buff aunque sea de enfriamiento.
  if (!/^T[123]\b/.test(text) && LOWER_IS_BETTER.test(s)) dir = -dir;
  return dir > 0 ? "buff" : "nerf";
}

/** Cambios por héroe, en el orden en que aparecen en las notas. */
export function parseHeroChanges(html: string, heroes: { id: number; name: string }[]): PatchHero[] {
  // Valve a veces omite el artículo («Doorman» por «The Doorman»). Primero los nombres largos.
  const names = heroes
    .flatMap((h) => [h.name, h.name.replace(/^The /, "")].map((name) => ({ id: h.id, name })))
    .filter((n) => /^[A-Z]/.test(n.name))
    .sort((a, b) => b.name.length - a.name.length);

  const byHero = new Map<number, HeroChange[]>();
  for (const line of lines(html)) {
    const hero = names.find((n) => line.startsWith(`${n.name}:`));
    if (!hero) continue;
    const rest = line.slice(hero.name.length + 1).trim();
    const m = /^([^:\d]{2,40}?) - (.+)$/.exec(rest);
    const ability = m ? m[1].trim() : null;
    const text = m ? m[2].trim() : rest;
    const list = byHero.get(hero.id) ?? [];
    list.push({ kind: classifyChange(text), ability, text });
    byHero.set(hero.id, list);
  }
  return [...byHero].map(([heroId, changes]) => ({ heroId, changes }));
}

/**
 * Añade a los cambios la traducción oficial de Valve. En español cada línea es «- Héroe: texto» o
 * «- Habilidad de Héroe: texto», en el mismo orden que en inglés, así que se emparejan por héroe y posición.
 * Si en un héroe no cuadra el número de líneas, se queda en inglés: mejor eso que un texto cambiado de sitio.
 * Muta `patch`.
 */
export function addSpanish(
  patch: PatchHero[],
  html: string,
  names: { id: number; name: string }[],
  abilities: Map<string, string>,
) {
  const found = new Map<number, string[]>();
  const sorted = [...names].sort((a, b) => b.name.length - a.name.length);
  for (const line of lines(html)) {
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const prefix = line.slice(0, colon);
    const hero = sorted.find((n) => prefix === n.name || prefix.endsWith(` de ${n.name}`));
    const text = line.slice(colon + 1).trim();
    if (!hero || !text) continue;
    const list = found.get(hero.id) ?? [];
    list.push(text[0].toLocaleUpperCase("es") + text.slice(1));
    found.set(hero.id, list);
  }
  for (const h of patch) {
    const es = found.get(h.heroId);
    const match = es?.length === h.changes.length;
    h.changes.forEach((ch, i) => {
      if (match) ch.es = es[i];
      const ability = ch.ability && abilities.get(ch.ability);
      if (ability) ch.abilityEs = ability;
    });
  }
}

/** Ancla de un héroe dentro de la página de un parche (la portada enlaza a ella). */
export const heroAnchor = (heroId: number) => `heroe-${heroId}`;

export type Verdict = "buff" | "nerf" | "change" | "fix";

export type ChangeCounts = { buff: number; nerf: number; change: number; fix: number };

export function countChanges(changes: HeroChange[]): ChangeCounts {
  const c: ChangeCounts = { buff: 0, nerf: 0, change: 0, fix: 0 };
  for (const ch of changes) c[ch.kind]++;
  return c;
}

/**
 * Balance del héroe en el parche: gana el lado con más cambios; empate, ajuste. Si solo hay correcciones
 * de errores, no es un cambio de balance y va aparte.
 */
export function verdict(c: ChangeCounts): Verdict {
  if (c.buff > c.nerf) return "buff";
  if (c.nerf > c.buff) return "nerf";
  if (c.buff + c.nerf + c.change === 0 && c.fix > 0) return "fix";
  return "change";
}
