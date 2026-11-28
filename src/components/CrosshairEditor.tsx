"use client";

import { useEffect, useState } from "react";
import { CopyBlock } from "@/components/CopyBlock";
import { useT } from "@/i18n/client";

/*
 * Las peticiones salen del navegador (la API permite CORS): mover un control no gasta peticiones del Worker.
 * `next.config.ts` tiene que permitir este origen en `connect-src`.
 */
const API = "https://api.deadlock-api.com/v1/crosshair";

/** Valores por defecto del juego, con los mismos nombres que usa la API. */
const DEFAULTS = {
  pip_gap_static: false,
  pip_width: 2,
  pip_height: 16,
  pip_gap: 4,
  pip_opacity: 0.5,
  pip_outline_border: 1,
  pip_outline_gap: 0,
  pip_outline_opacity: 0.7,
  dot_size: 4,
  dot_opacity: 0.7,
  dot_outline_border: 2,
  dot_outline_gap: 0,
  dot_outline_opacity: 0.7,
  color_r: 255,
  color_g: 255,
  color_b: 255,
  outline_color_r: 0,
  outline_color_g: 0,
  outline_color_b: 0,
};
type Settings = typeof DEFAULTS;
type NumberKey = Exclude<keyof Settings, "pip_gap_static">;
type FieldLabel = "width" | "height" | "gap" | "size" | "opacity" | "outlineBorder" | "outlineGap" | "outlineOpacity";
type Field = [key: NumberKey, label: FieldLabel, min: number, max: number];

const PIPS: Field[] = [
  ["pip_width", "width", 0, 20],
  ["pip_height", "height", 0, 60],
  ["pip_gap", "gap", -10, 40],
  ["pip_opacity", "opacity", 0, 1],
  ["pip_outline_border", "outlineBorder", 0, 10],
  ["pip_outline_gap", "outlineGap", 0, 10],
  ["pip_outline_opacity", "outlineOpacity", 0, 1],
];
const DOT: Field[] = [
  ["dot_size", "size", 0, 30],
  ["dot_opacity", "opacity", 0, 1],
  ["dot_outline_border", "outlineBorder", 0, 10],
  ["dot_outline_gap", "outlineGap", 0, 10],
  ["dot_outline_opacity", "outlineOpacity", 0, 1],
];

const NO_DOT = { dot_opacity: 0, dot_outline_opacity: 0 };
const PRESETS = {
  default: DEFAULTS,
  dot: { ...DEFAULTS, pip_opacity: 0, pip_outline_opacity: 0, dot_size: 5, dot_opacity: 1, dot_outline_border: 1, dot_outline_opacity: 1 },
  cross: { ...DEFAULTS, ...NO_DOT, pip_gap_static: true, pip_height: 8, pip_opacity: 1, pip_outline_opacity: 1 },
  both: { ...DEFAULTS, pip_gap_static: true, pip_height: 8, pip_gap: 6, pip_opacity: 1, dot_size: 3, dot_opacity: 1 },
} satisfies Record<string, Settings>;

const BACKGROUNDS = {
  dark: "#14100f",
  mid: "#6b6660",
  light: "#e8e4da",
  // Contraste variado, como una calle del juego: cielo, fachada y suelo.
  scene: "linear-gradient(165deg,#8fb7c9 0 34%,#b9855a 34% 52%,#4a3a35 52% 70%,#2c3b30 70%)",
};

const RESOLUTIONS = [1080, 1440, 2160];
const ZOOM = 6;

function toQuery(s: Settings): string {
  return new URLSearchParams(Object.entries(s).map(([k, v]) => [k, String(v)])).toString();
}

const toHex = (r: number, g: number, b: number) => `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
const fromHex = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Pide a la API los ajustes de un código; solo se quedan los campos conocidos y del tipo esperado. */
async function decode(code: string): Promise<Settings> {
  const res = await fetch(`${API}/code/settings?code=${encodeURIComponent(code)}`);
  if (!res.ok) throw new Error(String(res.status));
  const raw = (await res.json()) as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(DEFAULTS).map(([k, v]) => [k, typeof raw[k] === typeof v ? raw[k] : v]),
  ) as Settings;
}

export function CrosshairEditor() {
  const t = useT().crosshair;
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [background, setBackground] = useState<keyof typeof BACKGROUNDS>("scene");
  const [height, setHeight] = useState(1080);
  /** Respuesta de la API para una consulta concreta: si `query` ya no coincide, está desfasada. */
  const [result, setResult] = useState<{ query: string; code: string | null } | null>(null);
  const [broken, setBroken] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [importing, setImporting] = useState<"idle" | "busy" | "error">("idle");
  const [linked, setLinked] = useState(false);

  const query = toQuery(settings);
  const code = result?.query === query ? result.code : undefined;
  // La imagen espera a que el control se quede quieto, igual que el código.
  const [shown, setShown] = useState(query);

  useEffect(() => {
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      setShown(query);
      try {
        const res = await fetch(`${API}/settings/code?${query}`, { signal: abort.signal });
        if (!res.ok) throw new Error(String(res.status));
        const { code } = (await res.json()) as { code: string };
        setResult({ query, code });
      } catch {
        if (!abort.signal.aborted) setResult({ query, code: null });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [query]);

  // Un enlace compartido trae el código en la URL (?codigo=…).
  useEffect(() => {
    const shared = new URLSearchParams(window.location.search).get("codigo");
    if (!shared) return;
    let alive = true;
    decode(shared).then(
      (s) => alive && setSettings(s),
      () => {
        if (!alive) return;
        setDraft(shared);
        setImporting("error");
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((s) => ({ ...s, [key]: value }));

  async function load(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setImporting("busy");
    try {
      setSettings(await decode(draft.trim()));
      setDraft("");
      setImporting("idle");
    } catch {
      setImporting("error");
    }
  }

  async function copyLink() {
    if (!code) return;
    const url = new URL(window.location.href);
    url.search = new URLSearchParams({ codigo: code }).toString();
    window.history.replaceState(window.history.state, "", url);
    try {
      await navigator.clipboard.writeText(url.toString());
      setLinked(true);
      setTimeout(() => setLinked(false), 1800);
    } catch {
      // Sin permiso de portapapeles el enlace queda igualmente en la barra de direcciones.
    }
  }

  const image = (scale: number) => `${API}/settings/image?${shown}&screen_height=${height}&scale=${scale}`;

  const sliders = (fields: Field[]) =>
    fields.map(([key, label, min, max]) => (
      <label key={key} className="grid grid-cols-[1fr_auto] items-center gap-x-3 py-1.5">
        <span className="text-sm text-ivory-dim">{t.fields[label]}</span>
        <output className="text-sm font-semibold">{max === 1 ? `${Math.round(settings[key] * 100)} %` : settings[key]}</output>
        <input
          type="range"
          min={min}
          // Un código importado puede traer valores fuera del recorrido habitual: se amplía para no recortarlos.
          max={Math.max(max, settings[key])}
          step={max === 1 ? 0.05 : 1}
          value={settings[key]}
          onChange={(e) => set(key, Number(e.target.value))}
          className="field-range col-span-2"
        />
      </label>
    ));

  const colorPicker = (label: string, r: NumberKey, g: NumberKey, b: NumberKey) => (
    <label className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm text-ivory-dim">{label}</span>
      <input
        type="color"
        value={toHex(settings[r], settings[g], settings[b])}
        onChange={(e) => {
          const [x, y, z] = fromHex(e.target.value);
          setSettings((s) => ({ ...s, [r]: x, [g]: y, [b]: z }));
        }}
        className="h-9 w-16 cursor-pointer border border-brass-dim bg-ox-deep p-1"
      />
    </label>
  );

  return (
    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
      <div className="min-w-0 lg:sticky lg:top-4 lg:self-start">
        <div className="deco-frame relative grid h-[min(26rem,60vw)] min-h-[16rem] place-items-center overflow-hidden" style={{ background: BACKGROUNDS[background] }}>
          {broken === shown ? (
            <p role="alert" className="mx-6 bg-ox-deep px-4 py-3 text-sm text-ivory">{t.previewError}</p>
          ) : (
            // Imagen generada por la API a tamaño exacto: optimizarla la reescalaría y la emborronaría.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image(ZOOM)} alt={t.previewAlt} onError={() => setBroken(shown)} className="absolute left-6 top-6 h-[calc(100%-3rem)] w-[calc(100%-3rem)] object-scale-down [image-rendering:pixelated] max-sm:w-[calc(100%-9.5rem)]" />
          )}
          <span className="absolute bottom-6 right-6 grid justify-items-center gap-1 border border-brass-dim p-2" style={{ background: BACKGROUNDS[background] }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image(1)} alt="" className="max-h-24 max-w-24 object-contain" />
            <span className="bg-ox-deep px-1.5 text-[0.68rem] text-ivory">{t.real}</span>
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-3">
          <div role="group" aria-label={t.background} className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold uppercase tracking-[0.14em] text-ivory-dim">{t.background}</span>
            {(Object.keys(BACKGROUNDS) as (keyof typeof BACKGROUNDS)[]).map((k) => (
              <button key={k} type="button" aria-pressed={background === k} onClick={() => setBackground(k)} className="chip">
                {t.backgrounds[k]}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ivory-dim">{t.resolution}</span>
            <select value={height} onChange={(e) => setHeight(Number(e.target.value))} className="field-select">
              {RESOLUTIONS.map((r) => (
                <option key={r} value={r}>{`${r}p`}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-6">
          {code ? (
            <CopyBlock label={t.codeLabel} text={code} />
          ) : (
            <p role="status" className="border border-dashed border-brass-dim px-3 py-4 text-sm text-ivory-dim">
              {code === null ? t.codeError : t.codeLoading}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ivory-dim">{t.codeHint}</p>
            <button type="button" onClick={copyLink} disabled={!code} className="chip">
              <span aria-live="polite">{linked ? t.linkCopied : t.copyLink}</span>
            </button>
          </div>
        </div>

        <form onSubmit={load} className="mt-6">
          <label htmlFor="mira-codigo" className="text-xs font-semibold uppercase tracking-[0.14em] text-brass">
            {t.importLabel}
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="mira-codigo"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setImporting("idle");
              }}
              placeholder={t.importPlaceholder}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={importing === "error"}
              className="min-w-0 flex-1 border border-brass-dim bg-ox-deep px-3 py-2 text-sm text-ivory focus:border-brass"
            />
            <button type="submit" disabled={importing === "busy" || !draft.trim()} className="chip">
              {importing === "busy" ? t.importing : t.importButton}
            </button>
          </div>
          {importing === "error" && <p role="alert" className="mt-2 text-sm text-loss">{t.importError}</p>}
        </form>
      </div>

      <div className="min-w-0">
        <fieldset>
          <legend className="hero-heading">{t.presets}</legend>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((k) => (
              <button key={k} type="button" aria-pressed={query === toQuery(PRESETS[k])} onClick={() => setSettings(PRESETS[k])} className="chip">
                {t.preset[k]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="mt-8">
          <legend className="hero-heading">{t.groups.color}</legend>
          <div className="mt-2">
            {colorPicker(t.fields.color, "color_r", "color_g", "color_b")}
            {colorPicker(t.fields.outlineColor, "outline_color_r", "outline_color_g", "outline_color_b")}
          </div>
        </fieldset>
        <fieldset className="mt-8">
          <legend className="hero-heading">{t.groups.pips}</legend>
          <label className="mt-3 flex items-start gap-3 py-1.5 text-sm">
            <input
              type="checkbox"
              checked={settings.pip_gap_static}
              onChange={(e) => set("pip_gap_static", e.target.checked)}
              className="mt-0.5 size-4 accent-[var(--brass)]"
            />
            {t.fields.static}
          </label>
          {sliders(PIPS)}
        </fieldset>
        <fieldset className="mt-8">
          <legend className="hero-heading">{t.groups.dot}</legend>
          <div className="mt-2">{sliders(DOT)}</div>
        </fieldset>
      </div>
    </div>
  );
}
