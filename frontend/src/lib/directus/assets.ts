// Obrázky stahuje prohlížeč přímo z CMS subdomény (DIRECTUS_PUBLIC_URL), ne přes interní adresu.
export function assetUrl(publicUrl: string, fileId: string): string {
  return `${publicUrl}/assets/${encodeURIComponent(fileId)}`;
}

// Pole souboru vrací Directus jako ID, nebo jako objekt, když se do něj dotaz zanoří (`cover.id`).
export type FileReference = { id: string } | string | null | undefined;

export function fileUrl(publicUrl: string, file: FileReference): string | null {
  const fileId = typeof file === "object" ? file?.id : file;
  return fileId ? assetUrl(publicUrl, fileId) : null;
}

/** Položka, ve které jsou vybraná pole souborů nahrazená veřejnou URL obrázku (nebo null). */
export type WithImageUrls<T, K extends keyof T> = Omit<T, K> & { [P in K]: string | null };

export function withImageUrls<T extends object, K extends keyof T>(
  publicUrl: string,
  item: T,
  fields: readonly K[],
): WithImageUrls<T, K> {
  const result = { ...item } as Record<string, unknown>;
  for (const field of fields) {
    result[field as string] = fileUrl(publicUrl, item[field] as FileReference);
  }
  return result as WithImageUrls<T, K>;
}
