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

test('dragging a layer edge rewrites its mask, and undo restores it', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.strudelMirror?.code && !window.strudelMirror.code.startsWith('// LOADING'));
  await page.locator('.cm-content').click();
  await page.keyboard.press('Alt+m');
  await page.evaluate(async (code) => {
    window.strudelMirror.setCode(code);
    await window.strudelMirror.evaluate(false);
  }, `${SONG}\n$hats: s("hh*4").mask("<1 0>").slow(2)`);
  const map = page.getByRole('region', { name: 'Song map' });
  await expect(map.getByText('edit in code')).toHaveCount(1);

  const kick = map.locator('.songmap-lane').first();
  const area = await kick.locator('[data-lane-area]').boundingBox();
  const cell = area!.width / 16;
  await kick.hover();
  await kick.locator('.songmap-handle').first().hover();
  await page.mouse.down();
  await page.mouse.move(area!.x + cell * 8.5, area!.y + 10, { steps: 5 });
  await page.mouse.up();

  const popover = page.getByRole('dialog', { name: 'Change $kick' });
  await expect(popover).toContainText('<0!8 1!8>');
  await page.keyboard.press('Enter');
  await expect(popover).toBeHidden();
  await expect(page.locator('.cm-content')).toContainText('$kick: s("bd*4").mask("<0!8 1!8>")');

  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.locator('.cm-content')).toContainText('$kick: s("bd*4").mask("<0!4 1!12>")');

  const bass = map.locator('.songmap-lane').nth(1).locator('[data-lane-area]');
  const box = await bass.boundingBox();
  await page.keyboard.down('Shift');
  await page.mouse.move(box!.x + cell * 2.5, box!.y + 10);
  await page.mouse.down();
  await page.mouse.move(box!.x + cell * 5.5, box!.y + 10, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(page.getByRole('dialog', { name: 'Change $bass' })).toContainText('.mask("<1!2 0!4 1!10>")');
  await page.keyboard.press('Escape');
  await expect(page.locator('.cm-content')).not.toContainText('1!10');
});
