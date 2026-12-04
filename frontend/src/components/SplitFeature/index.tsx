import Image from "next/image";
import type { ReactNode } from "react";

import { revealDelay } from "@/lib/reveal";

type Props = {
  imageUrl: string | null;
  /** Fotka vpravo místo vlevo. */
  reverse?: boolean;
  children: ReactNode;
};

// Fotka a text vedle sebe (blok Fotka a text).
export function SplitFeature({ imageUrl, reverse = false, children }: Props) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      {imageUrl && (
        <div data-reveal className={`relative aspect-4/3 overflow-hidden bg-surface ${reverse ? "lg:order-2" : ""}`}>
          <Image src={imageUrl} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
          <span aria-hidden="true" className="absolute bottom-0 left-0 h-2 w-1/3 bg-brand-500" />
        </div>
      )}
      <div data-reveal style={revealDelay(1)}>
        {children}
      </div>
    </div>
  );
}
