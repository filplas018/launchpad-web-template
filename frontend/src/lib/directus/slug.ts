// Slug z URL se před dotazem na CMS ověří – náhodné adresy od botů tak nevytváří záznamy v cache.
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidSlug(slug: string): boolean {
  return slug.length <= 200 && SLUG_PATTERN.test(slug);
}
