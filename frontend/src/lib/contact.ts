// Odkazy z kontaktních údajů zadaných v CMS volným textem („+420 123 456 789“).

export function phoneHref(phone: string): string {
  // V tel: odkazu jen číslice a úvodní +, mezery a pomlčky z CMS pryč
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function emailHref(email: string): string {
  return `mailto:${email.trim()}`;
}
