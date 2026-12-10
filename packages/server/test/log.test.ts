import { describe, expect, it } from 'vitest';
import { createLogger } from '../src/core/log.ts';

describe('createLogger', () => {
  it('writes one JSON line for each call, with the time, the level and the event', () => {
    const lines: string[] = [];
    const log = createLogger(
      (l) => lines.push(l),
      () => new Date('2026-12-10T00:00:00.000Z'),
    );
    log.info('lookup.done', { outcome: 'success', deltas: 2 });
    log.error('server.failed', { code: 'X' });
    expect(lines.map((l) => JSON.parse(l) as unknown)).toEqual([
      {
        time: '2026-12-10T00:00:00.000Z',
        level: 'info',
        event: 'lookup.done',
        outcome: 'success',
        deltas: 2,
      },
      { time: '2026-12-10T00:00:00.000Z', level: 'error', event: 'server.failed', code: 'X' },
    ]);
  });

  it('uses the real clock by default', () => {
    const lines: string[] = [];
    createLogger((l) => lines.push(l)).info('x', {});
    expect(Date.parse((JSON.parse(lines[0]!) as { time: string }).time)).not.toBeNaN();
  });
});
