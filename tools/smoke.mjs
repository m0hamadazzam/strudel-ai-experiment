// Checks a deployed copilot: pnpm smoke https://your-app.example
const base = (process.argv[2] ?? '').replace(/\/$/, '');
if (!base) {
  console.error('Usage: pnpm smoke <url>');
  process.exit(1);
}

const origin = new URL(base).origin;
const agent = (body, headers = {}) =>
  fetch(`${base}/api/agent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin, ...headers },
    body: JSON.stringify(body),
  });

const question = {
  messages: [
    {
      id: 'smoke',
      role: 'user',
      parts: [{ type: 'text', text: 'Reply with one short sentence: what is s("bd sd")?' }],
    },
  ],
  code: '',
};

const checks = [
  ['home page loads', async () => (await fetch(base)).ok],
  ['health route', async () => (await (await fetch(`${base}/api/health`)).json()).ok === true],
  ['no API key in the page', async () => !/sk-ant-|sk-proj-|rnd_/.test(await (await fetch(base)).text())],
  ['other sites are blocked', async () => (await agent(question, { origin: 'https://evil.example' })).status === 403],
  [
    'copilot answers',
    async () => {
      const text = await (await agent(question)).text();
      return text.includes('"text-delta"') && !text.includes('"type":"error"');
    },
  ],
  [
    'rate limit kicks in',
    async () => {
      for (let i = 0; i < 15; i++) if ((await agent({})).status === 429) return true;
      return false;
    },
  ],
];

let failed = 0;
for (const [name, run] of checks) {
  const ok = await run().catch(() => false);
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
}
process.exit(failed ? 1 : 0);
