import { revealDelay } from "@/lib/reveal";

type Props = {
  items: { value: string; label: string }[];
};

// Velká čísla v barvě webu s popiskem (blok Text s čísly).
export function Stats({ items }: Props) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-10">
      {items.map((item, index) => (
        <div key={`${item.value}-${item.label}`} data-reveal style={revealDelay(index, 2)} className="flex flex-col-reverse">
          <dt className="mt-2 max-w-56 leading-relaxed text-ink/70">{item.label}</dt>
          <dd className="text-6xl font-semibold tracking-tight text-brand-500 md:text-7xl">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
