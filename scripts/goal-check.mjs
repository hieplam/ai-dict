// Goal check: runs every check of a goal manifest and prints one result for each goal row.
// Usage: node scripts/goal-check.mjs <manifest.json>
// Exit code 0 only when every row passes. Exit code 2 for a usage error.
// A check passes when its command exits with code 0 and each `expect` pattern matches one output line.
// A check with no `expect` pattern fails: a command that only exits with code 0 proves too little.
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const DEFAULT_TIMEOUT_MS = 15 * 60 * 1000;

function usage(message) {
  console.error(`${message}\nusage: node scripts/goal-check.mjs <manifest.json>`);
  process.exit(2);
}

function shell() {
  if (process.platform !== 'win32') return '/bin/bash';
  // Not `bash` from PATH: on Windows that can be the WSL launcher.
  const git = 'C:/Program Files/Git/bin/bash.exe';
  if (!existsSync(git)) usage(`Git Bash not found at ${git}`);
  return git;
}

function runCommand(command, timeoutMs) {
  const r = spawnSync(shell(), ['-c', command], {
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 64 * 1024 * 1024,
  });
  const timedOut = r.error?.code === 'ETIMEDOUT';
  return {
    timedOut,
    error: timedOut ? null : r.error ? String(r.error.message) : null,
    code: r.status,
    output: `${r.stdout ?? ''}${r.stderr ?? ''}`,
  };
}

// A reason never holds the output of the command: the output can hold a hostname or a token.
function checkResult(check, result, timeoutMs) {
  if (result.timedOut) return `timeout after ${timeoutMs} ms: ${check.command}`;
  if (result.error) return `could not run: ${check.command}: ${result.error}`;
  if (result.code !== 0) return `exit code ${result.code}: ${check.command}`;
  if (!check.expect?.length) return `the check has no expect pattern: ${check.command}`;
  const lines = result.output.split(/\r?\n/);
  for (const pattern of check.expect) {
    const re = new RegExp(pattern);
    if (!lines.some((l) => re.test(l)))
      return `no output line matches /${pattern}/: ${check.command}`;
  }
  return null;
}

function headSha() {
  const r = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : 'unknown';
}

const file = process.argv[2];
if (!file) usage('a manifest file is required');
let manifest;
try {
  manifest = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  usage(`cannot read manifest ${file}: ${e.message}`);
}
if (!Array.isArray(manifest.goals) || manifest.goals.length === 0)
  usage('the manifest has no goals');

const cache = new Map(); // one run for each distinct command
const failing = [];
let passed = 0;
for (const goal of manifest.goals) {
  const timeoutMs = goal.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let reason = null;
  if (!goal.checks?.length) reason = 'the row has no checks';
  for (const check of goal.checks ?? []) {
    if (!cache.has(check.command)) cache.set(check.command, runCommand(check.command, timeoutMs));
    reason = checkResult(check, cache.get(check.command), timeoutMs);
    if (reason) break;
  }
  if (reason) {
    failing.push(goal.id);
    console.log(`FAIL ${goal.id}: ${reason}`);
  } else {
    passed += 1;
    console.log(`PASS ${goal.id}`);
  }
}
const total = manifest.goals.length;
console.log(`Goal rows pass: ${passed} of ${total}`);
console.log(`loop-goals: ${JSON.stringify({ passed, total, failing, sha: headSha() })}`);
process.exit(failing.length === 0 ? 0 : 1);
