import { describe, expect, it } from 'vitest';
import { encodeSse } from '../src/http/sse.ts';

describe('encodeSse', () => {
  it('writes the event name, one data line of JSON and a blank line', () => {
    expect(encodeSse({ event: 'delta', data: { text: 'a\nb' } })).toBe(
      'event: delta\ndata: {"text":"a\\nb"}\n\n',
    );
  });
});
