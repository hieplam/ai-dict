/** The base URL of the live check. The flag --url wins, then --url-from <NAME> reads the variable NAME, then the defaults. */
export function resolveBaseUrl(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): { readonly url: string } | { readonly error: string } {
  const after = (flag: string): string | undefined => {
    const at = argv.indexOf(flag);
    return at >= 0 ? argv[at + 1] : undefined;
  };
  const from = after('--url-from');
  const explicit = after('--url');
  if (explicit === undefined && from !== undefined) {
    const value = env[from] ?? '';
    return value === '' ? { error: `${from} is not set` } : { url: value.replace(/\/+$/, '') };
  }
  const url = explicit ?? (env['LOOKUP_SERVER_URL'] || `http://127.0.0.1:${env['PORT'] || '8787'}`);
  return { url: url.replace(/\/+$/, '') };
}
