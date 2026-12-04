import { ChevronDown } from "lucide-react";

import { Markdown } from "@/components/Markdown";

type Props = {
  items: { question: string; answer?: string | null }[];
};

// Akordeon z nativního <details> – funguje bez JavaScriptu a se čtečkami obrazovky.
export function FaqList({ items }: Props) {
  return (
    <div className="grid gap-3">
      {items.map((faq) => (
        <details key={faq.question} data-reveal className="group bg-surface open:bg-white open:ring-1 open:ring-ink/10">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 p-6 text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
            {faq.question}
            <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-brand-700 transition-transform group-open:rotate-180" />
          </summary>
          {faq.answer && (
            <div className="px-6 pb-6 text-ink/75">
              <Markdown content={faq.answer} />
            </div>
          )}
        </details>
      ))}
    </div>
  );
}
