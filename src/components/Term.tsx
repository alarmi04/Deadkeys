"use client";

import { type CSSProperties, type FocusEvent, type PointerEvent as PointerEvent_, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { InfoIcon } from "@/components/Icons";

/**
 * Globo explicativo: se abre al pasar el ratón, al tocarlo (móvil) o al llegar con el teclado,
 * y se cierra con Escape o tocando fuera. Devuelve las props del contenedor, del botón y del globo.
 */
export function useTip() {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [shift, setShift] = useState(0);
  const wrap = useRef<HTMLSpanElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const hovering = useRef(false);

  // Si la burbuja se sale por un lado de la pantalla, se desplaza hacia dentro.
  useLayoutEffect(() => {
    if (!open || !bubble.current) return;
    const r = bubble.current.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const gap = 12;
    setShift((s) => {
      const left = r.left - s;
      const right = r.right - s;
      if (left < gap) return gap - left;
      if (right > vw - gap) return vw - gap - right;
      return 0;
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return {
    wrapProps: {
      ref: wrap,
      onPointerEnter: (e: PointerEvent_) => {
        if (e.pointerType !== "mouse") return;
        hovering.current = true;
        setOpen(true);
      },
      onPointerLeave: (e: PointerEvent_) => {
        if (e.pointerType !== "mouse") return;
        hovering.current = false;
        setOpen(false);
      },
    },
    triggerProps: {
      type: "button" as const,
      "aria-describedby": id,
      "aria-expanded": open,
      onClick: () => {
        // Con ratón ya se abrió al pasar por encima; el clic no debe cerrarla.
        if (!hovering.current) setOpen((o) => !o);
      },
      onFocus: (e: FocusEvent<HTMLButtonElement>) => {
        if (e.currentTarget.matches(":focus-visible")) setOpen(true);
      },
      onBlur: () => {
        if (!hovering.current) setOpen(false);
      },
    },
    bubbleProps: {
      ref: bubble,
      id,
      role: "tooltip",
      "data-open": open || undefined,
      style: { "--shift": `${shift}px` } as CSSProperties,
    },
  };
}

/** Término de jerga con su explicación en lenguaje llano. */
export function Term({ children, tip, className = "" }: { children: ReactNode; tip: string; className?: string }) {
  const { wrapProps, triggerProps, bubbleProps } = useTip();
  return (
    <span {...wrapProps} className={`term ${className}`}>
      <button {...triggerProps} className="term-trigger">
        {children}
        <InfoIcon size={13} className="term-icon" />
      </button>
      <span {...bubbleProps} className="term-bubble">
        {tip}
      </span>
    </span>
  );
}
