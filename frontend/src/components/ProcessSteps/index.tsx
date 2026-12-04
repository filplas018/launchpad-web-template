import { revealDelay } from "@/lib/reveal";

type Props = {
  steps: { title: string; text: string }[];
};

// Očíslovaný postup spolupráce – karty s barevnou horní linkou (blok Postup).
export function ProcessSteps({ steps }: Props) {
  return (
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {steps.map((step, index) => (
        <li key={step.title} data-reveal style={revealDelay(index)} className="border-t-4 border-brand-500 bg-white p-7">
          <span className="text-5xl font-semibold text-brand-500">{index + 1}</span>
          <h3 className="mt-5 text-xl font-semibold">{step.title}</h3>
          <p className="mt-2 leading-relaxed text-ink/70">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}
