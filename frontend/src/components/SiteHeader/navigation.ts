/** Je odkaz menu aktivní na aktuální adrese? Úvodní stránka jen přesně, ostatní i pro podstránky. */
export function isActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
