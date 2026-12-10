import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/**
 * Checks the value of an Authorization header against the access token (spec 3.2).
 * Both sides are hashed first, so the two buffers have the same length and the compare takes the same time
 * for a token of any length.
 */
export function isAuthorized(header: string | undefined, accessToken: string): boolean {
  if (header === undefined) return false;
  const match = /^Bearer (.+)$/i.exec(header);
  if (match === null) return false;
  return timingSafeEqual(digest(match[1]!), digest(accessToken));
}
