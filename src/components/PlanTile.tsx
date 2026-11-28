"use client";

import type { ReactNode } from "react";
import { useTip } from "@/components/Term";

/** Ficha ilustrada del plan de partida: a la vista, imagen y cifra; el detalle, en un globo. */
export function PlanTile({ children, tip, real }: { children: ReactNode; tip: ReactNode; real?: boolean }) {
  const { wrapProps, triggerProps, bubbleProps } = useTip();
  return (
    <span {...wrapProps} className="plan-tile" data-real={real || undefined}>
      <button {...triggerProps} className="plan-tile-btn">
        {children}
      </button>
      <span {...bubbleProps} className="term-bubble plan-bubble">
        {tip}
      </span>
    </span>
  );
}
