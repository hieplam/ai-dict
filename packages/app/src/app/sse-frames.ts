/**
 * Server-sent events (SSE) separate one event from the next with a BLANK LINE, and the spec
 * (WHATWG HTML 9.2) accepts CRLF, LF or a bare CR as a line terminator. A blank line is any of
 * those doubled. Longest alternative first, so `\r\n\r\n` wins over the `\r\r` branch.
 * Shared by the Gemini streaming path and the custom provider client.
 */
export const SSE_FRAME_DELIMITER = /\r\n\r\n|\n\n|\r\r/;
/** Same three terminators, single: splits the lines of one event apart. */
export const SSE_LINE_TERMINATOR = /\r\n|\n|\r/;
