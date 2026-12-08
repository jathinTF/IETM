/** App mount path without a trailing slash. Empty when the site is served from the domain root. */
export const appBase = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Prefix an in-app route so redirects still work when the site is mounted under /IETM. */
export function appPath(path: string) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${appBase}${normalized}`;
}

/** Prefix stored media paths such as /uploads/... when the app is not at the domain root. */
export function assetUrl(url?: string | null) {
  if (!url) return '';
  if (/^(https?:|blob:|data:)/i.test(url)) return url;
  if (url.startsWith('/') && appBase && !url.startsWith(`${appBase}/`)) return `${appBase}${url}`;
  return url;
}
