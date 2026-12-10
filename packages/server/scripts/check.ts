// The live check: bun run server:check [--url <base URL>]. Spec 6.
import { runLiveCheck } from '../src/check/live-check.ts';

const urlFlag = process.argv.indexOf('--url');
const baseUrl = (
  (urlFlag >= 0 ? process.argv[urlFlag + 1] : undefined) ??
  process.env['LOOKUP_SERVER_URL'] ??
  `http://127.0.0.1:${process.env['PORT'] ?? '8787'}`
).replace(/\/+$/, '');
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
