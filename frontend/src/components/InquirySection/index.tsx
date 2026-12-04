import { Container } from "@/components/Container";
import { INQUIRY_ANCHOR } from "@/components/InquirySection/anchor";
import { LocationCard } from "@/components/LocationCard";
import { SectionHeading } from "@/components/SectionHeading";
import { ContactForm } from "@/features/contact-form";
import type { LocationItem } from "@/lib/directus/collections";
import { getRuntimeEnv } from "@/lib/runtime-env";

type Props = {
  /** Kotva sekce (#formular) – na ni vedou tlačítka z ostatních bloků. */
  anchor?: string | null;
  eyebrow?: string | null;
  title?: string | null;
  text?: string | null;
  location: LocationItem | null;
  privacyPage: { permalink: string; title: string } | null;
};

// Sekce s formulářem (blok Formulář, stránka služby). Zprávu server doručí na e-mail vybrané
// provozovny (bez ní na záložní adresu); vedle formuláře jsou kontakty téže provozovny.
export async function InquirySection({ anchor, eyebrow, title, text, location, privacyPage }: Props) {
  // Veřejný klíč Turnstile je runtime proměnná (stejný image pro všechna prostředí)
  const { TURNSTILE_SITE_KEY } = await getRuntimeEnv();
  return (
    <section id={anchor || INQUIRY_ANCHOR} className="bg-surface py-24 md:py-32">
      <Container>
        <SectionHeading eyebrow={eyebrow} title={title} text={text} align="center" />
        <div className="mt-14 grid gap-8 lg:grid-cols-[1fr_22rem]">
          <div data-reveal className="bg-white p-6 sm:p-10">
            <ContactForm
              locationId={location?.id ?? null}
              privacyPage={privacyPage}
              turnstileSiteKey={TURNSTILE_SITE_KEY ?? null}
            />
          </div>
          {location && <LocationCard location={location} title="Nebo se ozvěte přímo" tone="dark" />}
        </div>
      </Container>
    </section>
  );
}
