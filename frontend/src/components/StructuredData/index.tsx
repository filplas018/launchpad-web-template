import { serializeJsonLd, type JsonLd } from "@/lib/structured-data";

/** Strukturovaná data schema.org pro vyhledávače (JSON-LD, `lib/structured-data.ts`). */
export function StructuredData({ data }: { data: JsonLd }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
