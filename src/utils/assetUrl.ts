/**
 * Resolve an internal static asset path (e.g. '/src/assets/images/foo.webp' or 'ch05/index.html')
 * against Vite's configured BASE_URL so both root ('/') and subpath (e.g. '/AntennasPropagation/')
 * deployments resolve cleanly without breaking Node unit tests.
 */
export function withBaseUrl(assetPath: string, baseOverride?: string): string {
  if (!assetPath) return assetPath;
  if (/^(?:https?:|data:|blob:|mailto:|#)/i.test(assetPath)) {
    return assetPath;
  }
  const rawBase =
    baseOverride ??
    (typeof import.meta !== 'undefined' &&
    typeof (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL === 'string'
      ? (import.meta as { env?: { BASE_URL?: string } }).env!.BASE_URL!
      : '/');
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const cleanPath = assetPath.replace(/^\/+/, '');
  return `${normalizedBase}${cleanPath}`;
}
