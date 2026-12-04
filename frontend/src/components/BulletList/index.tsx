import { revealDelay } from "@/lib/reveal";

type Props = {
  items: string[];
  tone?: "light" | "dark";
};

// Odrážky se čtverečky v barvě webu (výhody, co služba zahrnuje).
export function BulletList({ items, tone = "light" }: Props) {
  return (
    <ul className="grid gap-4">
      {items.map((item, index) => (
        <li key={item} data-reveal style={revealDelay(index, items.length)} className={`flex gap-4 text-lg font-medium ${tone === "dark" ? "text-white" : "text-ink"}`}>
          <span aria-hidden="true" className="mt-2.5 size-2.5 shrink-0 bg-brand-500" />
          {item}
        </li>
      ))}
    </ul>
  );
}
