import Image from "next/image";
import type { ReactNode } from "react";

import { Container } from "@/components/Container";

type Props = {
  imageUrl: string | null;
  children: ReactNode;
};

// Tmavá sekce přes celou šířku se ztmavenou fotkou v pozadí („Proč my“).
export function FeatureBand({ imageUrl, children }: Props) {
  return (
    <section className="relative isolate overflow-hidden bg-ink py-24 md:py-32">
      {imageUrl && (
        <>
          <Image src={imageUrl} alt="" fill sizes="100vw" className="-z-20 object-cover opacity-40" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-ink via-ink/85 to-ink/40" />
        </>
      )}
      <Container>{children}</Container>
    </section>
  );
}
