import Image from "next/image";

import { revealDelay } from "@/lib/reveal";

export type ImageTile = { id: number; title: string; text?: string | null; image: string | null };
export type ImageTilesVariant = "overlay" | "cards";

type Props = {
  tiles: ImageTile[];
  /** overlay = text přes fotku (do tmavé sekce), cards = fotka nad textem. */
  variant: ImageTilesVariant;
};

const SIZES = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";

// Fotodlaždice z bloku Fotodlaždice v CMS – typy zákazníků, sortiment, reference…
export function ImageTiles({ tiles, variant }: Props) {
  return variant === "overlay" ? <OverlayTiles tiles={tiles} /> : <CardTiles tiles={tiles} />;
}

function OverlayTiles({ tiles }: { tiles: ImageTile[] }) {
  // Řady po třech; zbylé dlaždice poslední řady se roztáhnou (1 = celá šířka, 2 = poloviny)
  const lastRow = tiles.length % 3;
  const spanOf = (index: number) =>
    index < tiles.length - lastRow ? "lg:col-span-2" : lastRow === 1 ? "lg:col-span-6" : "lg:col-span-3";
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
      {tiles.map((tile, index) => (
        <li
          key={tile.id}
          data-reveal
          style={revealDelay(index)}
          className={`group relative isolate flex min-h-80 flex-col justify-end overflow-hidden bg-ink-soft p-6 ${spanOf(index)}`}
        >
          {tile.image && (
            <Image
              src={tile.image}
              alt=""
              fill
              sizes={SIZES}
              className="-z-20 object-cover opacity-70 transition duration-500 group-hover:scale-105 group-hover:opacity-90"
            />
          )}
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-ink via-ink/50 to-transparent" />
          <span aria-hidden="true" className="mb-4 block h-1 w-10 bg-brand-500" />
          <h3 className="text-2xl font-semibold text-white">{tile.title}</h3>
          {tile.text && <p className="mt-2 max-w-md leading-relaxed text-white/75">{tile.text}</p>}
        </li>
      ))}
    </ul>
  );
}

function CardTiles({ tiles }: { tiles: ImageTile[] }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {tiles.map((tile, index) => (
        <li key={tile.id} data-reveal style={revealDelay(index)} className="group flex flex-col bg-surface text-ink">
          <div className="relative aspect-3/2 overflow-hidden bg-ink-soft">
            {tile.image && (
              <Image
                src={tile.image}
                alt=""
                fill
                sizes={SIZES}
                className="object-cover transition duration-500 group-hover:scale-105"
              />
            )}
          </div>
          <div className="border-t-4 border-brand-500 p-7">
            <h3 className="text-xl font-semibold">{tile.title}</h3>
            {tile.text && <p className="mt-2 leading-relaxed text-ink/70">{tile.text}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
