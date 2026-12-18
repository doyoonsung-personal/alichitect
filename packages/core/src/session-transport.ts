import type { SessionMemory } from './types.ts';

export const SESSION_REQUEST_BYTES = 512 * 1024;
const utf8 = new TextEncoder();
const jsonBytes = (value: unknown): number => utf8.encode(JSON.stringify(value)).byteLength;

/**
 * Serialize a transport-only copy of a committed session. Old cloud sessions can
 * fit in browser storage while exceeding the API's UTF-8 request cap.
 */
export function encodeSessionRequest<T extends { memory: SessionMemory }>(body: T): string {
  const { estimate: _legacyEstimate, ...memory } = body.memory;
  const encoded = JSON.stringify({ ...body, memory });
  let size = utf8.encode(encoded).byteLength;
  if (size <= SESSION_REQUEST_BYTES) return encoded;

  // Keep the diagrams, settings, summary and the most recent exchange intact.
  // Drop duplicate change logs and shorten older assistant prose before
  // shortening any older user messages. Never discard an entire customer turn.
  const turns = memory.turns.map(turn => ({ ...turn }));
  const lastUserIndex = turns.findLastIndex(turn => turn.role === 'user');
  for (const turn of turns) {
    if (turn.changes === undefined) continue;
    size -= jsonBytes(turn.changes) + ',"changes":'.length;
    delete turn.changes;
    if (size <= SESSION_REQUEST_BYTES) return JSON.stringify({ ...body, memory: { ...memory, turns } });
  }
  for (const role of ['assistant', 'user'] as const) {
    for (const turn of turns.slice(0, Math.max(0, lastUserIndex))) {
      if (turn.role !== role) continue;
      const chars = Array.from(turn.text);
      if (chars.length <= 600) continue;
      const abbreviated = chars.slice(0, 400).join('') + ' … ' + chars.slice(-197).join('');
      size -= jsonBytes(turn.text) - jsonBytes(abbreviated);
      turn.text = abbreviated;
      if (size <= SESSION_REQUEST_BYTES) return JSON.stringify({ ...body, memory: { ...memory, turns } });
    }
  }
  throw new RangeError('The saved design is too large to send.');
}
