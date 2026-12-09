import { expect, test } from '@playwright/test';

const SONG = `form("intro:4 drop:8 outro:4")
$drums: s("bd*4").during("drop")
$pad: note("<c3 eb3>").s("sawtooth")`;

test('the section bar shows the form and rewrites it', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.strudelMirror?.code && !window.strudelMirror.code.startsWith('// LOADING'));
  await page.locator('.cm-content').click();
  await page.keyboard.press('Alt+m');
  await page.evaluate(async (song) => {
    window.strudelMirror.setCode(song);
    await window.strudelMirror.evaluate(false);
  }, SONG);
  const sections = page.getByRole('group', { name: 'Song sections' });
  await expect(sections.getByRole('button', { name: 'drop, cycles 4 to 12' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Song map' }).getByText('16 cycles')).toBeVisible();

  const border = sections.getByRole('separator', { name: 'Border between intro and drop' });
  const track = await sections.locator('.songmap-section-track').boundingBox();
  const box = await border.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + 5);
  await page.mouse.down();
  await page.mouse.move(track!.x + (track!.width / 16) * 6, box!.y + 5, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('.cm-content')).toContainText('form("intro:6 drop:6 outro:4")');

  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.locator('.cm-content')).toContainText('form("intro:4 drop:8 outro:4")');

  await sections.getByRole('button', { name: /^outro/ }).click();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('end');
  await page.keyboard.press('Enter');
  await expect(page.locator('.cm-content')).toContainText('form("intro:4 drop:8 end:4")');

  await sections.getByRole('separator', { name: 'Border between drop and end' }).focus();
  await page.keyboard.press('Shift+ArrowLeft');
  await expect(page.locator('.cm-content')).toContainText('form("intro:4 drop:4 end:8")');
});
