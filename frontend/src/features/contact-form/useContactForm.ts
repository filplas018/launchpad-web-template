"use client";

import { type FormEvent, useState } from "react";
import { z } from "zod";

import { submitContact } from "./api";
import { type ContactField, type ContactFormValues, contactSchema } from "./schema";

export type ContactFormStatus = "idle" | "sending" | "success" | "error" | "rate-limited" | "verification-failed";
export type ContactFormErrors = Partial<Record<ContactField, string>>;

/** Token Cloudflare Turnstile pro odeslání (useTurnstile); null = ověření selhalo. */
export type VerificationToken = {
  getToken: () => Promise<string | null>;
  reset: () => void;
};

const emptyValues = (locationId: number | null): ContactFormValues => ({
  location_id: locationId,
  name: "",
  email: "",
  phone: "",
  message: "",
  website: "",
});

export function useContactForm(locationId: number | null, verification: VerificationToken) {
  const [values, setValues] = useState<ContactFormValues>(() => emptyValues(locationId));
  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [status, setStatus] = useState<ContactFormStatus>("idle");

  function setField(field: Exclude<keyof ContactFormValues, "location_id">, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") {
      return;
    }

    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
      const { fieldErrors } = z.flattenError(parsed.error);
      setErrors({
        name: fieldErrors.name?.[0],
        email: fieldErrors.email?.[0],
        phone: fieldErrors.phone?.[0],
        message: fieldErrors.message?.[0],
      });
      setStatus("idle");
      return;
    }

    setErrors({});
    setStatus("sending");
    const token = await verification.getToken();
    if (token === null) {
      setStatus("verification-failed");
      return;
    }
    const result = await submitContact({ ...parsed.data, turnstile_token: token });
    // Token platí pro jedno odeslání – další pokus (i po chybě) potřebuje nový
    verification.reset();
    if (result === "success") {
      setValues(emptyValues(locationId));
    }
    setStatus(result);
  }

  return { values, errors, status, setField, handleSubmit };
}
