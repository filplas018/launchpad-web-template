import type { Metadata } from "next";

import { ButtonLink } from "@/components/ButtonLink";
import { Container } from "@/components/Container";
import { Hero } from "@/components/Hero";

export const metadata: Metadata = {
  title: "Stránka nenalezena",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <>
      <Hero title="Stránka nenalezena" text="Stránka, kterou hledáte, neexistuje nebo byla přesunuta." size="compact" eyebrow="404" />
      <Container className="py-20">
        <ButtonLink href="/" arrow>
          Zpět na úvod
        </ButtonLink>
      </Container>
    </>
  );
}
