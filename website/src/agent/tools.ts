import { tool } from 'ai';
import { z } from 'zod';
import { lookupFunctions, searchDocs, summarize } from './docsIndex';

// On the model's last edit it puts its reply here, so a clean check ends the turn
// without another round trip (see endsTurn in browserTools.js).
const finalReply = z
  .string()
  .optional()
  .describe(
    'Only on your last edit of the turn: your reply to the user (1-3 short sentences). If the check passes, the turn ends and this is shown as your answer.',
  );

/**
 * The agent's tools.
 *
 * Server tools have an `execute` function and run inside the route.
 * Browser tools have none: the model's call is streamed to the browser, which
 * runs it against the live editor and Strudel runtime (see
 * `repl/components/copilot/agent/browserTools.js`) and sends the result back.
 */
export const tools = {
  // ---- server tools: Strudel docs, built from the code's own JSDoc ----
  lookup_functions: tool({
    description:
      'Get the full docs (description, parameters, examples) for Strudel functions by exact name or synonym. Use before using a function you are unsure about.',
    inputSchema: z.object({
      names: z.array(z.string()).min(1).max(10).describe('Function names, e.g. ["lpf", "every"]'),
    }),
    execute: async ({ names }) => lookupFunctions(names),
  }),
  search_docs: tool({
    description:
      'Search Strudel function docs by keywords when you do not know the function name, e.g. "reverb", "random choice", "swing".',
    inputSchema: z.object({ query: z.string().min(1) }),
    execute: async ({ query }) => ({ results: searchDocs(query).map(summarize) }),
  }),

  // ---- browser tools: run against the live editor and runtime ----
  edit_code: tool({
    description:
      'Replace one exact snippet of the editor code. old_string must match the current code exactly (including spaces) and be unique unless replace_all is true. Include enough surrounding text to make it unique. Returns the check result for the new code.',
    inputSchema: z.object({
      old_string: z.string().min(1).describe('Exact text to replace'),
      new_string: z.string().describe('Replacement text (can be empty to delete)'),
      replace_all: z.boolean().optional().describe('Replace every occurrence'),
      final_reply: finalReply,
    }),
  }),
  write_code: tool({
    description:
      'Replace the whole editor code. Only for a brand-new song or when the user asks for a full rewrite. Returns the check result.',
    inputSchema: z.object({
      code: z.string().min(1),
      final_reply: finalReply,
    }),
  }),
  check_code: tool({
    description:
      'Check the current working code with the real Strudel parser and the functions and sounds that are loaded right now. Returns a list of problems with line numbers.',
    inputSchema: z.object({}),
  }),
  list_sounds: tool({
    description:
      'List sound names that are loaded in the user\'s browser (samples, drum machines, synths). Optionally filter by a text query, e.g. "909", "piano", "bd".',
    inputSchema: z.object({ query: z.string().optional() }),
  }),
};

export type AgentTools = typeof tools;
