/*
 * Datos de contacto y del responsable del sitio, usados por /acerca, /privacidad y el pie de
 * página. Son datos públicos del proyecto (salen en el HTML); las variables de entorno permiten
 * cambiarlos sin tocar el código:
 *   NEXT_PUBLIC_CONTACT_EMAIL  correo público de contacto
 *   NEXT_PUBLIC_SITE_URL       URL pública, p. ej. https://deadkeys.app
 *   NEXT_PUBLIC_GA_ID          ID de Google Analytics 4 (G-XXXXXXXXXX); sin él no hay analítica
 *   NEXT_PUBLIC_ADSENSE_SLOT   ID numérico del bloque de anuncios de la portada; sin él no se pinta la franja
 */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "deadkeys.deadlock@gmail.com";
// El valor por defecto es el dominio real: si en el build la variable falta, no es una URL o es un
// dominio de ejemplo, canonical, sitemap y robots.txt no deben apuntar a un dominio ajeno.
const RAW_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
export const SITE_URL =
  /^https?:\/\//.test(RAW_SITE_URL) && !RAW_SITE_URL.includes("example.com") ? RAW_SITE_URL : "https://deadkeys.app";
export const LAST_UPDATED = { es: "28 de noviembre de 2026", en: "November 28, 2026" } as const;

/** URL absoluta de una ruta del sitio (sin barra final duplicada). */
export function absoluteUrl(path = "/"): string {
  return new URL(path, SITE_URL.endsWith("/") ? SITE_URL : `${SITE_URL}/`).toString();
}

/** Serializa JSON-LD de forma segura para incrustarlo en un <script>. */
export function jsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Migas de pan en formato schema.org. */
export function breadcrumbLd(trail: { name: string; path: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((t, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: t.name,
      item: absoluteUrl(t.path),
    })),
  };
}

/** Recorta un texto a una longitud razonable para meta description. */
export function clip(text: string, max = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

/** ID de medición de Google Analytics 4 (G-XXXXXXXXXX). Sin él no hay analítica. */
// Se valida el formato porque el ID se inserta en un script en línea.
const RAW_GA_ID = (process.env.NEXT_PUBLIC_GA_ID || "G-TPR3HP954C").trim();
export const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(RAW_GA_ID) ? RAW_GA_ID : "";

/** Token de Cloudflare Web Analytics. Es público: viaja en el HTML. */
export const CF_BEACON_TOKEN = "82541a4794eb434a900824ad898b245d";

/** Editor de Google AdSense. Es público: viaja en el HTML y en /ads.txt (public/ads.txt). */
export const ADSENSE_CLIENT = "ca-pub-7668781420020248";

const RAW_AD_SLOT = (process.env.NEXT_PUBLIC_ADSENSE_SLOT ?? "").trim();
export const ADSENSE_SLOT = /^\d{6,20}$/.test(RAW_AD_SLOT) ? RAW_AD_SLOT : "";
