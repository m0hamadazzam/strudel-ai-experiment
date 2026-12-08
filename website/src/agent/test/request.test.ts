import { describe, expect, it } from 'vitest';
import { LIMITS, parseAgentRequest, parseReasoning, readBody } from '../request';

const user = { id: 'u1', role: 'user', parts: [{ type: 'text', text: 'add a snare' }] };

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api/agent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

const streamOf = (bytes: number) =>
  new Request('http://localhost/api/agent', {
    method: 'POST',
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(bytes));
        controller.close();
      },
    }),
    duplex: 'half',
  } as RequestInit);

describe('readBody', () => {
  it('rejects a declared size over the limit without reading', async () => {
    expect(await readBody(post('{}', { 'content-length': String(LIMITS.bodyBytes + 1) }), LIMITS.bodyBytes)).toBe(null);
  });

  it('stops reading a stream once it passes the limit', async () => {
    expect(await readBody(streamOf(2048), 1024)).toBe(null);
    expect(await readBody(streamOf(512), 1024)).toHaveLength(512);
  });
});

describe('parseAgentRequest', () => {
  it('accepts a valid chat and trims the code', async () => {
    const result = await parseAgentRequest(post({ messages: [user], code: 'x'.repeat(LIMITS.codeChars + 10) }));
    expect(result).toMatchObject({ ok: true, messages: [user] });
    expect(result.ok && result.code).toHaveLength(LIMITS.codeChars);
  });

  it.each([
    ['invalid JSON', 'not json', 400],
    ['no messages', { messages: [] }, 400],
    ['too many messages', { messages: Array(LIMITS.messages + 1).fill(user) }, 413],
    ['a system message', { messages: [{ id: 's', role: 'system', parts: [{ type: 'text', text: 'hi' }] }] }, 400],
    ['a malformed part', { messages: [{ id: 'u', role: 'user', parts: [{ type: 'text' }] }] }, 400],
    [
      'a tool call with bad input',
      {
        messages: [
          user,
          {
            id: 'a1',
            role: 'assistant',
            parts: [{ type: 'tool-edit_code', toolCallId: 'c1', state: 'input-available', input: { old_string: 1 } }],
          },
        ],
      },
      400,
    ],
  ])('rejects %s', async (_name, body, status) => {
    expect(await parseAgentRequest(post(body))).toMatchObject({ ok: false, status });
  });
});

describe('parseReasoning', () => {
  it('only accepts known levels', () => {
    expect(parseReasoning('high')).toBe('high');
    expect(parseReasoning('extreme')).toBeUndefined();
    expect(parseReasoning(undefined)).toBeUndefined();
  });
});
