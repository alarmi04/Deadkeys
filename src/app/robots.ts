import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

const PRIVATE = ["/api/", "/tracker/ir", "/*/admin"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Perfiles, partidas y búsquedas llevan noindex en su metadata: no se bloquean aquí para que
        // el rastreador pueda leer ese noindex.
        disallow: PRIVATE,
      },
      {
        // Recorrían tracker y perfiles sin fin y cada visita agotaba la CPU del Worker. Un bot con
        // grupo propio ignora el de "*", así que hay que repetir sus reglas.
        userAgent: ["ClaudeBot", "GPTBot", "Applebot"],
        allow: "/",
        disallow: [...PRIVATE, "/*/tracker", "/*/jugadores/"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
