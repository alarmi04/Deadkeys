"use client";

import { useEffect, useRef } from "react";
import { readConsent, useConsent } from "@/components/CookieConsent";
import { BoltIcon, Icon } from "@/components/Icons";
import Link from "@/components/Link";
import type { Messages } from "@/i18n/messages";
import type { News as Release } from "@/lib/news";

const SEEN_KEY = "deadkeys-news-seen";

/**
 * ¿Toca abrir el modal solo? Sí, una única vez por versión y solo a quien ya había visitado la web.
 * A quien llega por primera vez se le apunta la versión actual: para esa persona nada es «nuevo».
 */
function shouldAutoOpen(id: string): boolean {
  try {
    const seen = localStorage.getItem(SEEN_KEY);
    if (seen === id) return false;
    // Cualquier dato nuestro (consentimiento, tier list, tracker) delata una visita anterior.
    const returning = seen !== null || Object.keys(localStorage).some((k) => /^(deadkey|deadlock-)/.test(k));
    if (!returning) {
      localStorage.setItem(SEEN_KEY, id);
      return false;
    }
    // El modal dejaría inservible el aviso de cookies: primero se responde a ese.
    return readConsent() !== null;
  } catch {
    // Sin almacenamiento no se puede recordar que ya se vio: mejor no abrirlo en cada visita.
    return false;
  }
}

/** Abre el modal y apunta la versión como vista. El foco va al propio diálogo, sin marcar ningún botón. */
function show(dialog: HTMLDialogElement | null, id: string) {
  if (!dialog || dialog.open) return;
  dialog.showModal();
  dialog.focus();
  try {
    localStorage.setItem(SEEN_KEY, id);
  } catch {}
}

/** Portada: resumen de la última actualización y modal con el detalle. */
export function News({ release, t }: { release: Release; t: Messages["home"]["news"] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const consent = useConsent();

  const close = () => dialog.current?.close();

  useEffect(() => {
    if (shouldAutoOpen(release.id)) show(dialog.current, release.id);
    // `consent` no se lee aquí: relanza la comprobación cuando se responde al aviso de cookies.
  }, [release.id, consent]);

  const date = (
    <p className="mt-1 text-sm text-ivory-dim">
      {t.updated} <time dateTime={release.date}>{release.dateLabel}</time>
    </p>
  );

  return (
    <section aria-labelledby="novedades" className="mt-4 border border-brass-dim bg-ox-deep px-5 py-5 sm:px-7">
      <h2 id="novedades" className="section-title">
        <BoltIcon />
        {t.title}
      </h2>
      {date}
      <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {release.items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                prefetch={false}
                className="flex items-center gap-2 py-1 text-sm font-semibold no-underline transition-colors hover:text-brass"
              >
                <Icon name={item.icon} className="flex-none text-brass" />
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => show(dialog.current, release.id)}
          aria-haspopup="dialog"
          className="flex-none cursor-pointer self-start border border-brass px-5 py-2 text-sm font-semibold uppercase tracking-[0.14em] text-brass transition-colors hover:bg-brass hover:text-ox-deep lg:self-auto"
        >
          {t.open}
        </button>
      </div>

      <dialog
        ref={dialog}
        tabIndex={-1}
        aria-labelledby="novedades-modal"
        // Un clic en el velo cae sobre el propio <dialog>; dentro, sobre su contenido.
        onClick={(e) => e.target === e.currentTarget && close()}
        className="news-modal m-auto max-h-[min(52rem,calc(100dvh-2rem))] w-[min(38rem,calc(100%-2rem))] flex-col overflow-hidden border border-brass bg-ox-deep p-0 text-ivory outline-none open:flex"
      >
        <header className="flex items-start justify-between gap-4 border-b border-brass-dim bg-[linear-gradient(180deg,var(--wine-raised),var(--ox))] px-5 py-4 sm:px-7">
          <div>
            <h2 id="novedades-modal" className="text-balance font-display text-2xl uppercase tracking-[0.12em] text-brass">
              {t.modalTitle}
            </h2>
            {date}
          </div>
          <button
            type="button"
            onClick={close}
            aria-label={t.close}
            className="inline-flex size-11 flex-none cursor-pointer items-center justify-center border border-brass-dim text-brass transition-colors hover:border-brass"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" />
            </svg>
          </button>
        </header>
        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:px-7">
          {release.items.map((item) => (
            <li key={item.href} className="flex gap-4 border-b border-brass-dim/40 py-4 last:border-b-0">
              <span className="grid size-11 flex-none place-items-center border border-brass-dim text-brass">
                <Icon name={item.icon} size={22} />
              </span>
              <div className="min-w-0">
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-0.5 text-sm text-ivory-dim">{item.text}</p>
                <Link
                  href={item.href}
                  prefetch={false}
                  onClick={close}
                  aria-label={`${t.goTo} ${item.title}`}
                  className="mt-1 inline-block py-1 text-sm font-semibold text-brass"
                >
                  {t.go} →
                </Link>
              </div>
            </li>
          ))}
        </ul>
        <footer className="flex justify-end border-t border-brass-dim px-5 py-4 sm:px-7">
          <button
            type="button"
            onClick={close}
            className="cursor-pointer border border-brass bg-brass px-6 py-2 text-sm font-semibold uppercase tracking-[0.14em] text-ox-deep hover:opacity-90"
          >
            {t.done}
          </button>
        </footer>
      </dialog>
    </section>
  );
}
