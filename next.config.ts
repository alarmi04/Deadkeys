import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Dominios de AdSense (script, marcos y medición de los anuncios).
const ads =
  "https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google https://*.googleadservices.com";

// CSP sin nonce (compatible con el renderizado estático). Google Analytics y AdSense solo se cargan tras el
// consentimiento. cloudflareinsights.com es Cloudflare Web Analytics (sin cookies): su script lo inserta
// Cloudflare al activarlo en el panel.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://static.cloudflareinsights.com ${ads}${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // Avatares de Steam, recursos de la API e imágenes de las notas de parche se cargan directamente.
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://api.deadlock-api.com https://cloudflareinsights.com ${ads}`,
  `frame-src 'self' ${ads}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  // "allow-popups": los anuncios abren al anunciante en una ventana nueva.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  /* config options here */
  poweredByHeader: false,
  // Sin metadata en streaming: título, canonical y hreflang van siempre en el <head> (Google ignora el
  // canonical y el hreflang del <body>). Los datos de generateMetadata salen de la caché.
  htmlLimitedBots: /.*/,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // El panel de administración no debe guardarse en cachés intermedias ni del navegador.
      { source: "/:lang/admin", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
  // Rendimiento pasó al menú de herramientas: los enlaces antiguos siguen funcionando.
  async redirects() {
    return [
      { source: "/rendimiento", destination: "/herramientas/rendimiento/complock", permanent: true },
      { source: "/rendimiento/complock", destination: "/herramientas/rendimiento/complock", permanent: true },
      // El comparador pasó a ser parte del tracker de jugadores.
      { source: "/herramientas/comparar", destination: "/tracker", permanent: true },
      { source: "/herramientas/rendimiento", destination: "/herramientas/rendimiento/complock", permanent: false },
    ];
  },
  images: {
    // Las imágenes se cargan directamente de su CDN (deadlock-api, Steam), sin pasar por /_next/image.
    // En Workers, /_next/image no optimiza nada (no hay binding IMAGES), no manda Cache-Control y cuesta
    // una petición del Worker por imagen: la tier list o los objetos gastaban 50-90 por visita del
    // límite de 100 000 al día del plan gratis.
    unoptimized: true,
    minimumCacheTTL: 2_592_000,
    remotePatterns: [
      { protocol: "https", hostname: "assets-bucket.deadlock-api.com" },
      { protocol: "https", hostname: "api.deadlock-api.com", pathname: "/v1/assets/**" },
      { protocol: "https", hostname: "avatars.steamstatic.com" },
      { protocol: "https", hostname: "clan.fastly.steamstatic.com" },
      { protocol: "https", hostname: "clan.akamai.steamstatic.com" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
