import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), 'goal-check.mjs');
const run = (...args: string[]) =>
  spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8' });

function manifestFile(goals: unknown[]): string {
  const file = join(mkdtempSync(join(tmpdir(), 'goal-')), 'm.json');
  writeFileSync(file, JSON.stringify({ goals }));
  return file;
}

describe('goal-check', () => {
  it('exits with 2 and a usage line when no manifest is given', () => {
    const r = run();
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage/i);
  });

  it('exits with 2 for a manifest file that does not exist', () => {
    expect(run(join(tmpdir(), 'no-such-goal-manifest.json')).status).toBe(2);
  });

  it('reports 0 of 1 and exits with 1 when the command prints nothing (stub check)', () => {
    const r = run(
      manifestFile([{ id: 1, outcome: 'x', checks: [{ command: 'true', expect: ['^OK$'] }] }]),
    );
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/^Goal rows pass: 0 of 1$/m);
    expect(r.stdout).toMatch(/^FAIL 1: no output line matches/m);
  });

  it('fails a check that has no expect pattern, also when the command exits with 0', () => {
    const r = run(manifestFile([{ id: 1, outcome: 'x', checks: [{ command: 'echo OK' }] }]));
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/^Goal rows pass: 0 of 1$/m);
  });

  it('passes a row whose command prints the anchored line, and exits with 0', () => {
    const r = run(
      manifestFile([{ id: 1, outcome: 'x', checks: [{ command: 'echo OK', expect: ['^OK$'] }] }]),
    );
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/^Goal rows pass: 1 of 1$/m);
  });

  it('fails the row when the command exits with a non-zero code', () => {
    const r = run(
      manifestFile([
        { id: 1, outcome: 'x', checks: [{ command: 'echo OK; exit 3', expect: ['^OK$'] }] },
      ]),
    );
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/^FAIL 1: exit code 3/m);
  });

  it('fails the row on a timeout', () => {
    const file = manifestFile([
      {
        id: 1,
        outcome: 'x',
        timeoutMs: 500,
        checks: [{ command: 'sleep 20; echo OK', expect: ['^OK$'] }],
      },
    ]);
    const r = run(file);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/^FAIL 1: timeout/m);
  });

  it('prints a loop-goals line with the failing ids and the head sha', () => {
    const r = run(
      manifestFile([
        { id: 1, outcome: 'a', checks: [{ command: 'echo OK', expect: ['^OK$'] }] },
        { id: 2, outcome: 'b', checks: [{ command: 'echo NO', expect: ['^OK$'] }] },
      ]),
    );
    expect(r.status).toBe(1);
    const line = r.stdout.split('\n').find((l) => l.startsWith('loop-goals: '));
    const json = JSON.parse(line!.slice('loop-goals: '.length)) as {
      passed: number;
      total: number;
      failing: number[];
      sha: string;
    };
    expect(json).toMatchObject({ passed: 1, total: 2, failing: [2] });
    expect(json.sha).toMatch(/^[0-9a-f]{40}$/);
  });

  it('runs a command that two rows share one time', () => {
    const dir = mkdtempSync(join(tmpdir(), 'goal-'));
    const counter = join(dir, 'count.txt').split('\\').join('/');
    const command = `echo x >> "${counter}"; echo SHARED`;
    const check = { command, expect: ['^SHARED$'] };
    const r = run(
      manifestFile([
        { id: 1, outcome: 'a', checks: [check] },
        { id: 2, outcome: 'b', checks: [check] },
      ]),
    );
    expect(r.status).toBe(0);
    expect(readFileSync(counter, 'utf8').trim().split('\n')).toHaveLength(1);
  });

  it('never prints the output of a failing command', () => {
    const r = run(
      manifestFile([
        { id: 1, outcome: 'x', checks: [{ command: 'echo SECRET-$((1+1)); exit 1', expect: [] }] },
      ]),
    );
    expect(r.stdout + r.stderr).not.toContain('SECRET-2');
  });
});
