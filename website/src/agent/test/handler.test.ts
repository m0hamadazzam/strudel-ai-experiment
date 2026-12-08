import { readUIMessageStream, type UIMessage } from 'ai';
import { describe, expect, it } from 'vitest';
import { lookupFunctions, searchDocs } from '../docsIndex';
import { createAgentResponse } from '../handler';
import { scriptedModel } from './scriptedModel';

const userMessage = (text: string): UIMessage => ({ id: 'u1', role: 'user', parts: [{ type: 'text', text }] });

async function lastMessage(response: Response) {
  let last: UIMessage | undefined;
  const chunks = response.body!.pipeThrough(new TextDecoderStream());
  // Parse the SSE stream into UI message chunks.
  const parsed = chunks.pipeThrough(
    new TransformStream<string, any>({
      transform(text, controller) {
        for (const line of text.split('\n')) {
          if (line.startsWith('data: ') && line !== 'data: [DONE]') controller.enqueue(JSON.parse(line.slice(6)));
        }
      },
    }),
  );
  for await (const message of readUIMessageStream({ stream: parsed })) last = message;
  return last!;
}

describe('docs index', () => {
  it('finds functions by name and synonym', () => {
    const { found, notFound } = lookupFunctions(['lpf', 'cutoff', '.room(', 'nopeFunction']);
    expect(found.map((f) => f.name)).toEqual(['lpf', 'lpf', 'room']);
    expect(notFound[0].name).toBe('nopeFunction');
  });
  it('searches by keyword', () => {
    expect(searchDocs('reverb').map((d) => d.name)).toContain('room');
  });
});

describe('createAgentResponse', () => {
  it('runs server tools in a loop, then hands browser tools to the client', async () => {
    const model = scriptedModel([
      { toolCalls: [{ name: 'lookup_functions', input: { names: ['lpf'] } }] },
      { toolCalls: [{ name: 'edit_code', input: { old_string: 'bd', new_string: 'bd sd' } }] },
    ]);
    const steps: number[] = [];
    const response = await createAgentResponse({
      messages: [userMessage('add a snare')],
      code: 's("bd")',
      model,
      modelSpec: 'test/scripted',
      onUsage: (usage) => steps.push(usage.inputTokens ?? 0),
    });
    const message = await lastMessage(response);
    const tools = message.parts.filter((p) => p.type.startsWith('tool-')) as any[];
    expect(tools.map((t) => [t.type, t.state])).toEqual([
      ['tool-lookup_functions', 'output-available'],
      ['tool-edit_code', 'input-available'],
    ]);
    expect(tools[0].output.found[0].name).toBe('lpf');
    expect(message.metadata).toMatchObject({ model: 'test/scripted', usage: { inputTokens: 200, outputTokens: 40 } });
    expect(steps).toHaveLength(2);
    expect(steps.reduce((a, b) => a + b, 0)).toBe(200);

    // The model saw the instructions and the current code at the end of the prompt.
    const prompt = model.doStreamCalls[0].prompt;
    expect(prompt[0].role).toBe('system');
    expect(model.doStreamCalls[0].maxOutputTokens).toBe(8192);
    expect(JSON.stringify(prompt.at(-1))).toContain('1| s(\\"bd\\")');
  });
});
