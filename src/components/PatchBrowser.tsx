"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { heroAnchor, type Verdict } from "@/lib/patch-notes";

type Group = {
  verdict: Verdict;
  label: string;
  heroes: { id: number; name: string; icon: ReactNode; counts: ReactNode; entry: ReactNode }[];
};

type Labels = { list: string; prev: string; next: string; close: string };

const TONE: Record<Verdict, string> = {
  buff: "text-win",
  nerf: "text-loss",
  change: "text-brass",
  fix: "text-ivory-dim",
};

/** Esquina escalonada; las otras tres son la misma, girada. */
function Corner({ className }: { className: string }) {
  return (
    <svg width="46" height="46" viewBox="0 0 46 46" fill="none" stroke="currentColor" aria-hidden="true" className={`hero-card-corner ${className}`}>
      <path d="M1 45V1h44" strokeWidth="2" />
      <path d="M8 36V8h28" strokeWidth="2" />
      <path d="M14 26V14h12" />
      <path d="M2 2h9v9H2z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Remate central del marco: gradas y un rombo. */
function Crest() {
  return (
    <svg width="132" height="26" viewBox="0 0 132 26" aria-hidden="true" className="hero-card-crest">
      <path d="M0 14h22V9h18V4h16l10-4 10 4h16v5h18v5h22" fill="var(--ox)" stroke="currentColor" strokeWidth="2" />
      <path d="M30 18h22l6-5h16l6 5h22" fill="none" stroke="var(--brass-dim)" />
      <path d="m66 5 6 7-6 7-6-7z" fill="currentColor" />
    </svg>
  );
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="22" height="12" viewBox="0 0 22 12" aria-hidden="true" className={dir === "left" ? "rotate-180" : undefined}>
      <path d="M0 6h20M15 1l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * Retratos de los héroes de un parche, agrupados por veredicto. Cada uno abre una tarjeta con sus cambios,
 * desde la que se puede pasar al héroe anterior o siguiente (también con las flechas del teclado).
 */
export function PatchBrowser({ groups, labels }: { groups: Group[]; labels: Labels }) {
  const [selected, setSelected] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const all = groups.flatMap((g) => g.heroes);
  const pos = all.findIndex((h) => h.id === selected);
  const current = pos < 0 ? undefined : all[pos];

  // La portada enlaza a /parches#heroe-N: se llega con la tarjeta de ese héroe abierta.
  useEffect(() => {
    const fromHash = () => {
      const hero = groups.flatMap((g) => g.heroes).find((h) => `#${heroAnchor(h.id)}` === window.location.hash);
      if (hero) setSelected(hero.id);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [groups]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (selected === null) d.close();
    else if (!d.open) d.showModal();
    scroller.current?.scrollTo(0, 0);
  }, [selected]);

  /** Abre, cambia o cierra (null) la tarjeta y deja la URL apuntando a lo que se ve. */
  function show(id: number | null) {
    setSelected(id);
    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, "", id === null ? pathname + search : `#${heroAnchor(id)}`);
  }

  function open(e: MouseEvent, id: number) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    show(id);
  }

  const step = (by: number) => {
    if (pos >= 0) show(all[(pos + by + all.length) % all.length].id);
  };

  return (
    <>
      <div role="group" aria-label={labels.list} className="space-y-10">
        {groups.map((g) => (
          <section key={g.verdict} aria-label={`${g.label} (${g.heroes.length})`}>
            <h3 className={`flex items-baseline gap-3 border-b pb-2 font-display text-2xl uppercase tracking-[0.14em] ${TONE[g.verdict]}`}>
              {g.label}
              <span className="font-sans text-base text-ivory-dim">{g.heroes.length}</span>
            </h3>
            <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
              {g.heroes.map((h) => (
                <li key={h.id}>
                  <a
                    href={`#${heroAnchor(h.id)}`}
                    onClick={(e) => open(e, h.id)}
                    aria-haspopup="dialog"
                    className="group flex h-full flex-col items-center gap-2 border border-brass-dim/60 bg-ox-deep px-2 pt-4 pb-3 text-center no-underline transition-[border-color,background-color,translate] duration-200 hover:-translate-y-0.5 hover:border-brass hover:bg-wine motion-reduce:hover:translate-y-0"
                  >
                    <span className={`flex border p-0.5 ${TONE[g.verdict]} border-current`}>{h.icon}</span>
                    <span className="max-w-full break-words leading-tight text-ivory group-hover:text-brass">{h.name}</span>
                    <span className="flex justify-center [&>span]:justify-center">{h.counts}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {/* Escape cierra de serie; un clic en el fondo también (el propio <dialog> es el destino). */}
      <dialog
        ref={dialog}
        className="hero-card"
        aria-labelledby={current ? `${heroAnchor(current.id)}-nombre` : undefined}
        onClose={() => selected !== null && show(null)}
        onClick={(e) => e.target === e.currentTarget && show(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") step(-1);
          if (e.key === "ArrowRight") step(1);
        }}
      >
        <div className="hero-card-frame">
          <Crest />
          <Corner className="top-0 left-0" />
          <Corner className="top-0 right-0 rotate-90" />
          <Corner className="right-0 bottom-0 rotate-180" />
          <Corner className="bottom-0 left-0 -rotate-90" />

          <div ref={scroller} className="hero-card-scroll px-4 pt-8 pb-5 sm:px-9">
            {all.map((h) => (
              <div key={h.id} hidden={h.id !== selected}>
                {h.entry}
              </div>
            ))}
          </div>

          <div className="relative z-10 mx-3 flex items-center justify-between gap-2 border-t border-brass-dim pt-3 pb-1 sm:mx-8">
            <button
              type="button"
              onClick={() => step(-1)}
              disabled={all.length < 2}
              aria-label={labels.prev}
              className="flex h-10 w-12 cursor-pointer items-center justify-center text-brass transition-colors hover:bg-wine hover:text-ivory disabled:cursor-default disabled:opacity-40"
            >
              <Chevron dir="left" />
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => show(null)}
              className="cursor-pointer border border-brass px-6 py-1.5 text-sm uppercase tracking-[0.14em] text-brass transition-colors hover:bg-brass hover:text-ox-deep"
            >
              {labels.close}
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              disabled={all.length < 2}
              aria-label={labels.next}
              className="flex h-10 w-12 cursor-pointer items-center justify-center text-brass transition-colors hover:bg-wine hover:text-ivory disabled:cursor-default disabled:opacity-40"
            >
              <Chevron dir="right" />
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
