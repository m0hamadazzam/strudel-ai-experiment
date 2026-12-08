import { expect, test, type Route } from '@playwright/test';

const NEW_CODE = 's("bd*4").bank("tr909")';

const sse = (chunks: object[]) => [...chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`), 'data: [DONE]\n\n'].join('');

const fulfillStream = (route: Route, chunks: object[]) =>
  route.fulfill({
    headers: { 'content-type': 'text/event-stream', 'x-vercel-ai-ui-message-stream': 'v1' },
    body: sse([{ type: 'start' }, { type: 'start-step' }, ...chunks, { type: 'finish-step' }, { type: 'finish' }]),
  });

test('the copilot proposes a change that can be accepted', async ({ page }) => {
  let calls = 0;
  await page.route('**/api/agent', (route) =>
    calls++ === 0
      ? fulfillStream(route, [
          {
            type: 'tool-input-available',
            toolCallId: 'call-1',
            toolName: 'write_code',
            input: { code: NEW_CODE, final_reply: 'Added a four-on-the-floor kick.' },
          },
        ])
      : fulfillStream(route, [
          { type: 'text-start', id: 't1' },
          { type: 'text-delta', id: 't1', delta: 'Done.' },
          { type: 'text-end', id: 't1' },
        ]),
  );

  await page.goto('/');
  const sidebar = page.getByRole('complementary', { name: 'Copilot' });
  const composer = sidebar.getByRole('textbox', { name: 'Message the copilot' });
  await composer.fill('Add a kick');
  await sidebar.getByRole('button', { name: 'Send' }).click();

  await sidebar.getByRole('button', { name: 'Accept all' }).click();
  await expect(page.locator('.cm-content')).toContainText(NEW_CODE);
  await expect(sidebar.getByText(/accepted/)).toBeVisible();
});
