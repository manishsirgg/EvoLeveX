/** Match a module and its descendants, not similarly prefixed routes. */
export function isModulePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + '/')
}
