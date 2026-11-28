import type { Metadata } from "next";
import { OG_LOCALE, languageAlternates, localePath, locales, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/server";

type Opts = {
  lang: Locale;
  /** Ruta sin prefijo de idioma ("/heroes/1"). */
  path: string;
  title: string;
  description: string;
  images?: { url: string; alt?: string }[];
  /** Páginas de datos personales o efímeras: no se indexan. */
  noindex?: boolean;
};

/** Metadatos completos de una página: canonical, hreflang, Open Graph y Twitter en el idioma de la ruta. */
export function pageMeta({ lang, path, title, description, images, noindex }: Opts): Metadata {
  const url = localePath(lang, path);
  // El openGraph de una página sustituye al heredado, así que la imagen por defecto se pone aquí.
  const ogImages = images?.length ? images : [{ url: `/${lang}/opengraph-image`, width: 1200, height: 630, alt: title }];
  return {
    title,
    description,
    alternates: noindex ? undefined : { canonical: url, languages: languageAlternates(path) },
    openGraph: {
      type: "website",
      siteName: getMessages(lang).common.siteName,
      title,
      description,
      url,
      locale: OG_LOCALE[lang],
      alternateLocale: locales.filter((l) => l !== lang).map((l) => OG_LOCALE[l]),
      images: ogImages,
    },
    twitter: {
      // Las imágenes propias (retrato de héroe, icono de objeto) no son apaisadas: la grande las recortaría.
      card: images?.length ? "summary" : "summary_large_image",
      title,
      description,
      images: ogImages.map((i) => i.url),
    },
    robots: noindex ? { index: false, follow: false } : undefined,
  };
}
