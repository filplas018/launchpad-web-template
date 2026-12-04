type Props = {
  eyebrow?: string | null;
  title?: string | null;
  text?: string | null;
  tone?: "light" | "dark";
  align?: "left" | "center";
  className?: string;
};

// Nadtitulek (malý barevný text VELKÝMI PÍSMENY) + nadpis + text – rytmus celého webu.
export function SectionHeading({ eyebrow, title, text, tone = "light", align = "left", className = "" }: Props) {
  const dark = tone === "dark";
  return (
    <div data-reveal className={`${align === "center" ? "mx-auto text-center" : ""} max-w-3xl ${className}`}>
      {eyebrow && (
        <p className={`text-sm font-semibold tracking-wider uppercase ${dark ? "text-brand-500" : "text-brand-700"}`}>
          {eyebrow}
        </p>
      )}
      {title && (
        <h2 className={`mt-3 text-3xl font-semibold tracking-tight text-balance md:text-5xl ${dark ? "text-white" : "text-ink"}`}>
          {title}
        </h2>
      )}
      {text && <p className={`mt-5 text-lg leading-relaxed ${dark ? "text-white/75" : "text-ink/70"}`}>{text}</p>}
    </div>
  );
}
