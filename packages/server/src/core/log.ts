/** A log field is a number, a flag, a fixed word or null. It is never a free text of a user or of the SDK. */
export type LogFields = Readonly<Record<string, string | number | boolean | null>>;

export interface Logger {
  info(event: string, fields: LogFields): void;
  error(event: string, fields: LogFields): void;
}

/**
 * Log rule (spec 3.5): the line `lookup.done` holds the outcome, the model, the duration, the number of deltas, the
 * number of characters and the cost. It never holds the word, the sentence, the page URL, the answer, a token or an
 * error text of the SDK. The type LogFields keeps free text out of the call sites.
 */
export function createLogger(
  write: (line: string) => void,
  now: () => Date = () => new Date(),
): Logger {
  const emit = (level: 'info' | 'error', event: string, fields: LogFields): void => {
    write(JSON.stringify({ time: now().toISOString(), level, event, ...fields }));
  };
  return {
    info: (event, fields) => emit('info', event, fields),
    error: (event, fields) => emit('error', event, fields),
  };
}
