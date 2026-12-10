// The live check: bun run server:check [--url <base URL> | --url-from <VARIABLE NAME>]. Spec 6.
import { runLiveCheck } from '../src/check/live-check.ts';
import { resolveBaseUrl } from './base-url.ts';

const resolved = resolveBaseUrl(process.argv, process.env);
if ('error' in resolved) {
  console.log(`LOOKUP FAIL setup: ${resolved.error}`);
  process.exit(1);
}
const baseUrl = resolved.url;
const accessToken = process.env['LOOKUP_ACCESS_TOKEN'] ?? '';

if (accessToken === '') {
  console.log('LOOKUP FAIL setup: LOOKUP_ACCESS_TOKEN is not set');
  process.exit(1);
}
const ok = await runLiveCheck({
  baseUrl,
  accessToken,
  fetch: (url, init) => fetch(url, init),
  print: (line) => console.log(line),
});
process.exit(ok ? 0 : 1);
