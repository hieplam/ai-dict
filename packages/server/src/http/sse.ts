/** One Server-Sent Event of the lookup stream (spec 3.2). */
export interface SseEvent {
  readonly event: 'delta' | 'done' | 'error';
  readonly data: unknown;
}

export const SSE_HEADERS: Readonly<Record<string, string>> = {
  'content-type': 'text/event-stream; charset=utf-8',
  'cache-control': 'no-store',
  // A reverse proxy must not hold the events back.
  'x-accel-buffering': 'no',
};

export function encodeSse(e: SseEvent): string {
  return `event: ${e.event}\ndata: ${JSON.stringify(e.data)}\n\n`;
}

/**
 * Turns an async iterable of events into a byte stream. `onCancel` runs when the client closes the stream,
 * and the source iterator is closed too, so the lookup behind it stops.
 */
export function sseStream(
  events: AsyncIterable<SseEvent>,
  onCancel: () => void,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const iterator = events[Symbol.asyncIterator]();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const next = await iterator.next();
      if (next.done === true) controller.close();
      else controller.enqueue(encoder.encode(encodeSse(next.value)));
    },
    async cancel() {
      onCancel();
      await iterator.return?.();
    },
  });
}
