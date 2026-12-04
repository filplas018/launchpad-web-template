"use client";

import Link from "next/link";
import { useId } from "react";

import type { ContactField } from "./schema";
import { type ContactFormStatus, useContactForm } from "./useContactForm";
import { useTurnstile } from "./useTurnstile";

const STATUS_MESSAGES: Partial<Record<ContactFormStatus, { text: string; tone: "success" | "error" }>> = {
  success: { text: "Děkujeme, zprávu jsme přijali. Ozveme se co nejdříve.", tone: "success" },
  error: { text: "Zprávu se nepodařilo odeslat. Zkuste to prosím znovu, nebo nám zavolejte.", tone: "error" },
  "rate-limited": { text: "Odeslali jste příliš mnoho zpráv. Zkuste to prosím za minutu.", tone: "error" },
  "verification-failed": {
    text: "Nepodařilo se ověřit, že nejste robot. Zkuste zprávu odeslat znovu, případně obnovte stránku.",
    tone: "error",
  },
};

type FieldConfig = { name: ContactField; label: string; type: "text" | "email" | "tel"; autoComplete: string };

// Vlevo kontaktní údaje, vpravo zpráva
const CONTACT_FIELDS: FieldConfig[] = [
  { name: "name", label: "Jméno", type: "text", autoComplete: "name" },
  { name: "phone", label: "Telefon (nepovinné)", type: "tel", autoComplete: "tel" },
  { name: "email", label: "E-mail", type: "email", autoComplete: "email" },
];

const inputClass =
  "mt-2 block w-full border-0 bg-surface px-4 py-3.5 text-ink ring-1 ring-transparent transition placeholder:text-ink/40 focus:bg-white focus:ring-2 focus:ring-brand-500 focus:outline-none aria-invalid:ring-red-600";

type Props = {
  /** Provozovna z CMS, na jejíž e-mail server zprávu doručí; null = záložní adresa (CONTACT_EMAIL_TO). */
  locationId: number | null;
  /** Textová stránka o ochraně osobních údajů z Nastavení webu – odkaz pod tlačítkem. */
  privacyPage?: { permalink: string; title: string } | null;
  /** Veřejný klíč Cloudflare Turnstile (TURNSTILE_SITE_KEY); bez něj je ochrana vypnutá. */
  turnstileSiteKey?: string | null;
};

export function ContactForm({ locationId, privacyPage, turnstileSiteKey = null }: Props) {
  // Na stránce může být víc formulářů – ID polí musí být unikátní
  const formId = useId();
  const { containerRef, activate, getToken, reset } = useTurnstile(turnstileSiteKey);
  const { values, errors, status, setField, handleSubmit } = useContactForm(locationId, { getToken, reset });
  const message = STATUS_MESSAGES[status];
  const sending = status === "sending";

  function fieldProps(name: ContactField) {
    const error = errors[name];
    return {
      id: `${formId}-${name}`,
      name,
      value: values[name],
      "aria-invalid": error ? true : undefined,
      "aria-describedby": error ? `${formId}-${name}-error` : undefined,
      className: inputClass,
    };
  }

  function fieldError(name: ContactField) {
    const error = errors[name];
    return (
      error && (
        <p id={`${formId}-${name}-error`} className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      )
    );
  }

  return (
    // První focus v kterémkoliv poli načte Cloudflare Turnstile – do odeslání má token hotový
    <form noValidate onSubmit={handleSubmit} onFocus={activate} className="relative">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="grid gap-6">
          {CONTACT_FIELDS.map((field) => (
            <div key={field.name}>
              <label htmlFor={`${formId}-${field.name}`} className="block text-sm font-semibold">
                {field.label}
              </label>
              <input
                {...fieldProps(field.name)}
                type={field.type}
                autoComplete={field.autoComplete}
                onChange={(event) => setField(field.name, event.target.value)}
              />
              {fieldError(field.name)}
            </div>
          ))}
        </div>
        <div className="flex flex-col">
          <label htmlFor={`${formId}-message`} className="block text-sm font-semibold">
            Zpráva
          </label>
          <textarea
            {...fieldProps("message")}
            rows={8}
            className={`${inputClass} flex-1 resize-y`}
            onChange={(event) => setField("message", event.target.value)}
          />
          {fieldError("message")}
        </div>
      </div>

      {/* Honeypot: skrytý přes CSS (ne type=hidden – ten boti přeskakují), mimo pořadí tabulátoru
          a čteček obrazovky. Vyplní ho jen bot. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor={`${formId}-website`}>Web (nevyplňujte)</label>
        <input
          id={`${formId}-website`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={(event) => setField("website", event.target.value)}
        />
      </div>

      {/* Cloudflare Turnstile: ověřuje neviditelně, políčko ukáže jen při podezřelém provozu */}
      {turnstileSiteKey && <div ref={containerRef} className="mt-6 empty:hidden" />}

      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
        <button
          type="submit"
          disabled={sending}
          className="rounded-full bg-brand-500 px-8 py-3.5 font-medium text-on-brand transition-colors hover:bg-brand-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:opacity-60"
        >
          {sending ? "Odesílám…" : "Odeslat zprávu"}
        </button>
        {privacyPage && (
          <p className="max-w-sm text-sm text-ink/60">
            Odesláním zprávy berete na vědomí{" "}
            <Link href={privacyPage.permalink} className="underline underline-offset-4 hover:text-ink">
              zpracování osobních údajů
            </Link>
            .
          </p>
        )}
      </div>

      {message && (
        <p
          role={message.tone === "error" ? "alert" : "status"}
          className={`mt-6 font-medium ${message.tone === "error" ? "text-red-700" : "text-green-800"}`}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
