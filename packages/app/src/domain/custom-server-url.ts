/**
 * Server URL rule for the custom provider (ADR 0002, spec 4.1): `https://` with any host, or
 * `http://` with the host `localhost` or `127.0.0.1`. One trailing slash is removed.
 * Returns the normalized base URL, or undefined when the value breaks the rule.
 * Pure: no `URL` global, so the domain stays free of platform APIs.
 */
const URL_SHAPE = /^(https?):\/\/([^\s/?#@]+)(\/[^\s?#]*)?$/i;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/i;

export function normalizeCustomServerUrl(raw: string): string | undefined {
  const value = raw.trim();
  const m = URL_SHAPE.exec(value);
  if (!m) return undefined;
  const scheme = m[1]!.toLowerCase();
  const host = m[2]!;
  if (scheme === 'http' && !LOCAL_HOST.test(host)) return undefined;
  return value.endsWith('/') ? value.slice(0, -1) : value;
}
