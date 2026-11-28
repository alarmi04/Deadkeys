"use client";

import { type KeyboardEvent, type ReactNode, useRef, useState, useSyncExternalStore } from "react";

export type HeroTab = { id: string; label: string; content: ReactNode };

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/**
 * Pestañas de la ficha de héroe. Todos los paneles llegan ya renderizados del servidor (los buscadores
 * los leen); aquí solo se muestra uno. La pestaña elegida queda en el `#` de la URL para poder enlazarla.
 */
export function HeroTabs({ tabs, label }: { tabs: HeroTab[]; label: string }) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
  const [chosen, setChosen] = useState<string | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const active = tabs.find((t) => t.id === (chosen ?? hash))?.id ?? tabs[0]?.id;

  const select = (id: string) => {
    setChosen(id);
    // replaceState: cambiar de pestaña no llena el historial ni mueve la página.
    window.history.replaceState(window.history.state, "", `#${id}`);
  };

  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const last = tabs.length - 1;
    const next =
      e.key === "ArrowRight" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    select(tabs[next].id);
    buttons.current[next]?.focus();
  };

  return (
    <div className="mt-12">
      <div role="tablist" aria-label={label} className="hero-tabs">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={t.id === active}
            aria-controls={`panel-${t.id}`}
            tabIndex={t.id === active ? 0 : -1}
            onClick={() => select(t.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className="hero-tab"
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={t.id !== active} className="pt-10">
          {t.content}
        </div>
      ))}
    </div>
  );
}
