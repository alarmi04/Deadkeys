"use client";

import { useEffect, useRef } from "react";
import { useConsent } from "@/components/CookieConsent";
import { ADSENSE_CLIENT, ADSENSE_SLOT } from "@/lib/site";

const SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;

/** Franja de AdSense. No carga nada de Google sin consentimiento. */
export function AdStrip({ label, className }: { label: string; className?: string }) {
  if (useConsent() !== "granted") return null;
  return (
    <>
      {/* React lo sube al <head> y no lo duplica. */}
      <script async src={SRC} crossOrigin="anonymous" />
      {ADSENSE_SLOT && <AdUnit label={label} className={className} />}
    </>
  );
}

function AdUnit({ label, className = "" }: { label: string; className?: string }) {
  const requested = useRef(false);

  useEffect(() => {
    // Cada <ins> admite una sola petición (en desarrollo los efectos se ejecutan dos veces).
    if (requested.current) return;
    requested.current = true;
    const w = window as unknown as { adsbygoogle?: unknown[] };
    try {
      (w.adsbygoogle ??= []).push({});
    } catch {}
  }, []);

  return (
    // Si Google no tiene anuncio que servir, la franja desaparece entera.
    <aside
      aria-label={label}
      className={`border-y border-brass-dim/40 py-3 has-[ins[data-ad-status=unfilled]]:hidden ${className}`}
    >
      <p className="mb-2 text-center text-xs text-ivory-dim">{label}</p>
      <ins
        className="adsbygoogle block min-h-[90px] w-full"
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={ADSENSE_SLOT}
        data-ad-format="horizontal"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
