import type { CSSProperties } from "react";

// Animace prvků při scrollu (components/ScrollEffects, globals.css): prvek s atributem `data-reveal`
// vyjede zespodu, jakmile se dostane do obrazovky. Položky mřížky jdou postupně – zpoždění se počítá
// jen v rámci řádku, aby se další řady nezpožďovaly čím dál víc.
const STEP_MS = 90;

export function revealDelay(index: number, columns = 3): CSSProperties {
  return { "--reveal-delay": `${(index % columns) * STEP_MS}ms` } as CSSProperties;
}
