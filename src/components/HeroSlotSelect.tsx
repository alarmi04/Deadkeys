"use client";

import Image from "next/image";
import { useState } from "react";

type Option = { id: number; name: string; small: string };

/**
 * Hueco de héroe para un formulario GET: retrato grande que cambia al elegir y un `select` nativo debajo.
 * El `select` sigue siendo el control real (funciona sin JavaScript y con lector de pantalla); el retrato es el reflejo visual.
 */
export function HeroSlotSelect({
  name,
  label,
  anyLabel,
  heroes,
  defaultValue,
  tone,
}: {
  name: string;
  label: string;
  anyLabel: string;
  heroes: Option[];
  defaultValue: number | null;
  tone: "ally" | "enemy";
}) {
  const [value, setValue] = useState(defaultValue != null ? String(defaultValue) : "");
  const hero = heroes.find((h) => String(h.id) === value);
  const ring = tone === "ally" ? "border-brass" : "border-loss";

  return (
    <label className="flex w-[8.5rem] flex-col items-center gap-3 sm:w-40">
      <span
        className={`relative grid size-24 place-items-center overflow-hidden rounded-full border-2 bg-ox-deep transition-colors sm:size-28 ${
          hero ? ring : "border-dashed border-brass-dim"
        }`}
        aria-hidden="true"
      >
        {hero?.small ? (
          <Image key={hero.id} src={hero.small} alt="" fill sizes="112px" className="slot-pop object-cover object-top" />
        ) : (
          <svg width="34" height="34" viewBox="0 0 24 24" className="text-brass-dim">
            <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        )}
      </span>
      <span className="sr-only">{label}</span>
      <select name={name} value={value} onChange={(e) => setValue(e.target.value)} className="field-select w-full text-center">
        <option value="">{anyLabel}</option>
        {heroes.map((h) => (
          <option key={h.id} value={h.id}>
            {h.name}
          </option>
        ))}
      </select>
    </label>
  );
}
