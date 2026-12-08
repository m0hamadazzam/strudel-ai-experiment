import { expect, test } from '@playwright/test';

const SONG = `$kick: s("bd*4").mask("<0!4 1!12>")
$bass: note("<c2 eb2>").struct("x(3,8)").s("sawtooth")`;

test('the song map follows the code and links lanes to it', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.strudelMirror?.code && !window.strudelMirror.code.startsWith('// LOADING'));
  await page.locator('.cm-content').click();
  await page.keyboard.press('Alt+m');
  const map = page.getByRole('region', { name: 'Song map' });
  await expect(map).toBeVisible();

  await page.evaluate(async (code) => {
    window.strudelMirror.setCode(code);
    await window.strudelMirror.evaluate(false);
  }, SONG);
  await expect(map.getByText('16 cycles')).toBeVisible();
  await expect(map.getByRole('button', { name: 'kick' })).toBeVisible();
  await expect(page.locator('.cm-content')).toBeFocused();

  await map.getByRole('button', { name: 'bass' }).click();
  await expect(page.locator('.cm-line[style*="box-shadow"]')).toHaveText(/\$bass/);
  await expect(page.locator('.cm-content')).toBeFocused();

  await page.evaluate(async () => {
    window.strudelMirror.setCode('$kick: s("bd*4"');
    await window.strudelMirror.evaluate(false);
  });
  await expect(map.getByText(/code error/)).toBeVisible();
  await expect(map.getByRole('button', { name: 'kick' })).toBeVisible();

  await page.keyboard.press('Alt+m');
  await expect(map).toBeHidden();
});
