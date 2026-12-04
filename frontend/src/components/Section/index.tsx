import type { ReactNode } from "react";

import { Container } from "@/components/Container";

// Pozadí sekce volitelné v CMS (pole Pozadí u bloků)
const BACKGROUNDS = {
  white: "bg-white text-ink",
  surface: "bg-surface text-ink",
  dark: "bg-ink text-white",
} as const;

export type SectionBackground = keyof typeof BACKGROUNDS;

type Props = {
  background?: SectionBackground | null;
  id?: string;
  /** Užší kontejner pro čtení textu. */
  narrow?: boolean;
  children: ReactNode;
};

export function Section({ background, id, narrow = false, children }: Props) {
  return (
    <section id={id} className={`py-20 md:py-28 ${BACKGROUNDS[background ?? "white"]}`}>
      <Container className={narrow ? "max-w-4xl" : ""}>{children}</Container>
    </section>
  );
}

/** Barva textu nadpisů podle pozadí sekce. */
export function toneOf(background: SectionBackground | null | undefined): "light" | "dark" {
  return background === "dark" ? "dark" : "light";
}
