export const BROWSER_TOOLS = ['edit_code', 'write_code', 'check_code', 'list_sounds'] as const;
export type BrowserTool = (typeof BROWSER_TOOLS)[number];

export const isBrowserTool = (name: string): name is BrowserTool => (BROWSER_TOOLS as readonly string[]).includes(name);

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
}

export interface MessageMetadata {
  model?: string;
  usage?: Usage;
}
