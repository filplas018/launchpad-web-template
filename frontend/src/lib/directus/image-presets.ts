// Šířky obrázků pro next/image (next.config.ts) a zároveň presety transformací v Directusu
// (cms/directus-config/collections/settings.json, klíč web-<šířka>, WebP, kvalita 75, bez zvětšení).
// Directus transformuje jen podle presetů – libovolné ?width=… by šlo zneužít k zaplnění disku.
// Nová šířka = přidat ji sem i do presetů Directusu.
export const IMAGE_SIZES = [64, 128, 256, 384];
export const DEVICE_SIZES = [640, 828, 1080, 1280, 1920, 2560];

const PRESET_WIDTHS = [...IMAGE_SIZES, ...DEVICE_SIZES];

/** Klíč presetu pro požadovanou šířku: nejmenší preset, který ji pokryje (jinak největší). */
export function presetKey(width: number): string {
  const preset = PRESET_WIDTHS.find((presetWidth) => presetWidth >= width) ?? PRESET_WIDTHS[PRESET_WIDTHS.length - 1];
  return `web-${preset}`;
}
