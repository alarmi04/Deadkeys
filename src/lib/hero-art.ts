import type { CSSProperties } from "react";

/**
 * Altura del centro de la cara en cada tarjeta de héroe (280×380), de 0 (arriba) a 1 (abajo).
 * Cada ilustración la coloca en un sitio distinto, así que un recorte fijo corta a algunos (Rem).
 * Se mide a ojo sobre `icon_hero_card`; los héroes sin entrada usan DEFAULT_FACE.
 */
const FACE: Record<number, number> = {
  1: 0.45, 2: 0.55, 3: 0.4, 4: 0.42, 6: 0.48, 7: 0.46, 8: 0.46, 10: 0.4, 11: 0.4, 12: 0.43,
  13: 0.48, 14: 0.43, 15: 0.39, 16: 0.5, 17: 0.43, 18: 0.48, 19: 0.43, 20: 0.48, 25: 0.45, 27: 0.47,
  31: 0.42, 35: 0.45, 50: 0.43, 52: 0.45, 58: 0.42, 60: 0.46, 63: 0.46, 64: 0.44, 65: 0.46, 66: 0.42,
  67: 0.47, 69: 0.43, 72: 0.48, 76: 0.48, 77: 0.42, 78: 0.45, 79: 0.54, 80: 0.48, 81: 0.5, 84: 0.47,
  85: 0.46, 86: 0.42, 87: 0.44, 88: 0.46,
};
const DEFAULT_FACE = 0.45;

/** Estilo para una imagen `.hero-art` dentro de un `.hero-art-box`: centra la cara sea cual sea el recorte. */
export function heroArtStyle(heroId: number): CSSProperties {
  return { "--face": FACE[heroId] ?? DEFAULT_FACE } as CSSProperties;
}
