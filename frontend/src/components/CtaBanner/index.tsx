import { ButtonLink } from "@/components/ButtonLink";
import { Container } from "@/components/Container";

type Props = {
  title?: string | null;
  text?: string | null;
  label?: string | null;
  href?: string | null;
};

// Výzva na konci stránky – pruh v barvě webu.
export function CtaBanner({ title, text, label, href }: Props) {
  return (
    <section className="bg-white py-24">
      <Container>
        <div data-reveal className="relative overflow-hidden bg-brand-500 px-8 py-14 md:px-16 md:py-20">
          <div className="relative max-w-2xl">
            {title && <h2 className="text-3xl font-semibold tracking-tight text-balance text-on-brand md:text-5xl">{title}</h2>}
            {text && <p className="mt-5 text-lg leading-relaxed text-on-brand/80">{text}</p>}
            {label && href && (
              <ButtonLink href={href} arrow className="mt-8 bg-ink !text-white hover:bg-ink-soft">
                {label}
              </ButtonLink>
            )}
          </div>
          <span aria-hidden="true" className="absolute -right-16 -bottom-24 size-80 rounded-full border-[3rem] border-on-brand/10" />
        </div>
      </Container>
    </section>
  );
}
