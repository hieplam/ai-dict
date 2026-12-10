// Shared path helpers for scripts/hard-rule/ scanners. Not a scanner: the name must not match
// run-all.mjs's check-*.mjs discovery pattern.
//
// Scanners compare repo-relative POSIX strings ('packages/app/src/ui/x.ts') against rule scopes
// and exclusions.json. On Windows node:path gives backslashes, so convert in one place.

import { relative, sep } from 'node:path';

/** Repo-relative path of `absPath` under `repoRoot`, always with '/' separators. */
export function repoRelative(repoRoot, absPath) {
  return relative(repoRoot, absPath).split(sep).join('/');
}
