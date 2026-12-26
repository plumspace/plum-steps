import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { unzipSync, strFromU8 } from 'fflate';
import { parseDocument } from '../src/core.ts';

const app = pathToFileURL(resolve('dist/index.html')).href;
async function open(page: Page) {
  await page.goto(app);
  await page.locator('.screen').waitFor();
  if ((await page.locator('html').getAttribute('lang')) === 'ko')
    await page.locator('.lang').click();
  await expect(page.locator('.field input')).toHaveValue('Save the trip');
}
async function download(page: Page, info: TestInfo, option = 0) {
  await page.locator('.main-actions .primary').click();
  await page.locator('.format').nth(option).click();
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('dialog .primary').click(),
  ]);
  const file = info.outputPath(dl.suggestedFilename());
  await dl.saveAs(file);
  return file;
}
async function placeCover(page: Page) {
  await page.getByRole('button', { name: 'Redact', exact: true }).click();
  const r = (await page.locator('.screen').boundingBox())!;
  await page.mouse.move(r.x + r.width * 0.75, r.y + r.height * 0.75);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width * 0.25, r.y + r.height * 0.25, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('.screen .cover')).toHaveCount(1);
}

test('interactive guide in an offline tab, text round trip and no external requests', async ({
  page,
  context,
}, info) => {
  const requests: string[] = [];
  context.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url());
  });
  await context.setOffline(true);
  await open(page);
  const userText = '한글 & <sample> "Demo"';
  await page.getByLabel('Guide title').fill(userText);
  await page.locator('.field input').fill('First step');
  await page.locator('textarea').fill('First line\nSecond line');
  await page.getByRole('button', { name: 'Teal' }).click();
  await page.locator('.screen').click({ position: { x: 40, y: 70 } });
  await page.locator('.main-actions .secondary').click();
  const frame = page.frameLocator('iframe');
  await expect(frame.locator('#caption')).toHaveText('First step');
  await frame.locator('#pin').click();
  await expect(frame.locator('#count')).toHaveText('2 / 4');
  await page.locator('.modal-head button').click();
  const file = await download(page, info);
  const html = await readFile(file, 'utf8');
  const data = parseDocument(html);
  expect(data.title).toBe(userText);
  expect(data.slides[0].point?.x).toBeLessThan(0.2);
  const view = await context.newPage();
  await view.goto(pathToFileURL(file).href);
  await expect(view.locator('h1')).toHaveText(userText);
  await expect(view.locator('#detail')).toHaveText('First line\nSecond line');
  await view.locator('#zoom').click();
  await expect(view.locator('dialog')).toBeVisible();
  await view.locator('#close').click();
  await view.keyboard.press('End');
  await expect(view.locator('#next')).toHaveText('Replay');
  await view.locator('#next').click();
  await expect(view.locator('#count')).toHaveText('1 / 4');
  await view.locator('#play').click();
  await expect(view.locator('#play')).toHaveText('Pause');
  await view.locator('#play').click();
  if (info.project.name === 'chromium') {
    const audit = await new AxeBuilder({ page: view }).analyze();
    expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
    const pdf = await view.pdf({ format: 'A4', printBackground: true });
    expect(pdf.toString('latin1').match(/\/Type \/Page\b/g)?.length).toBe(4);
  }
  await page.locator('input[data-import]').setInputFiles(file);
  await expect(page.locator('.field input')).toHaveValue('First step');
  await expect(page.locator('.history button').first()).toBeDisabled();
  await expect(page.locator('textarea')).toHaveValue('First line\nSecond line');
  expect(requests).toEqual([]);
});

test('cover every step, verify exported pixels and remove edit history', async ({ page }, info) => {
  await open(page);
  await placeCover(page);
  await page.getByText('Apply covers to all').click();
  await expect(page.locator('.thumbnail .cover')).toHaveCount(4);
  const original = await page.locator('.screen img').getAttribute('src');
  const file = await download(page, info);
  const html = await readFile(file, 'utf8');
  const data = parseDocument(html);
  expect(html.includes(original!)).toBe(false);
  for (const s of data.slides) {
    expect(s.image.startsWith('data:image/png;base64,')).toBeTruthy();
    const pixel = await page.evaluate(async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas').getContext('2d')!;
      c.drawImage(img, img.width / 2, img.height / 2, 1, 1, 0, 0, 1, 1);
      return Array.from(c.getImageData(0, 0, 1, 1).data);
    }, s.image);
    expect(pixel).toEqual([32, 32, 43, 255]);
  }
  await page.locator('input[data-import]').setInputFiles(file);
  await expect(page.locator('.thumbnail .cover')).toHaveCount(0);
  await expect(page.locator('.history button').first()).toBeDisabled();
});

test('move, duplicate, remove, undo and redo', async ({ page }) => {
  await open(page);
  await page.getByLabel('Duplicate step').click();
  await expect(page.locator('.thumb')).toHaveCount(5);
  await page.getByLabel('Move later').click();
  await expect(page.locator('.thumb').nth(1)).toHaveText('2Create a collection');
  await page.getByLabel('Delete step').click();
  await expect(page.locator('.thumb')).toHaveCount(4);
  await page.getByLabel('Undo').click();
  await expect(page.locator('.thumb')).toHaveCount(5);
  await page.getByLabel('Redo').click();
  await expect(page.locator('.thumb')).toHaveCount(4);
  await page.locator('.screen').focus();
  const before = await page.locator('.target').getAttribute('style');
  await page.keyboard.press('Shift+ArrowLeft');
  expect(await page.locator('.target').getAttribute('style')).not.toEqual(before);
});

test('import images with different orientations, reject other files without data loss', async ({
  page,
}) => {
  await open(page);
  const images = await page.evaluate(() => {
    return [
      [900, 450],
      [400, 900],
    ].map(([w, h]) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d')!.fillRect(0, 0, w, h);
      return c.toDataURL().split(',')[1];
    });
  });
  await page.locator('input[data-import]').setInputFiles(
    images.map((value, i) => ({
      name: 'private-' + i + '.png',
      mimeType: 'image/png',
      buffer: Buffer.from(value, 'base64'),
    })),
  );
  await expect(page.locator('.thumb')).toHaveCount(2);
  await expect(page.locator('.field input')).toHaveValue('');
  await page.locator('.thumb').last().click();
  await expect(page.locator('.screen img')).toHaveJSProperty('naturalHeight', 900);
  await page.locator('.field input').fill('Portrait');
  await page.locator('input[type=file]:not([multiple])').setInputFiles({
    name: 'new.png',
    mimeType: 'image/png',
    buffer: Buffer.from(images[0], 'base64'),
  });
  await expect(page.locator('.screen img')).toHaveJSProperty('naturalHeight', 450);
  await expect(page.locator('.field input')).toHaveValue('Portrait');
  await page.locator('input[data-import]').setInputFiles({
    name: 'other.html',
    mimeType: 'text/html',
    buffer: Buffer.from('<html>Not a guide</html>'),
  });
  await expect(page.getByRole('alert')).toContainText('Plum Steps');
  await expect(page.locator('.thumb')).toHaveCount(2);
});

test('Korean and English layouts on a phone and narrow laptop', async ({ page }) => {
  await open(page);
  for (const width of [320, 390, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.locator('.lang').click();
    await expect(page.locator('.field input')).toHaveValue('여행지 저장하기');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width + 1,
    );
    await page.locator('.lang').click();
    await expect(page.locator('.field input')).toHaveValue('Save the trip');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width + 1,
    );
  }
});

test('Markdown ZIP and animated GIF decode', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium', 'Binary outputs tested in Chromium');
  await open(page);
  await placeCover(page);
  const file = await download(page, info, 1);
  const files = unzipSync(await readFile(file));
  expect(Object.keys(files)).toHaveLength(5);
  expect(strFromU8(files['README.md'])).toContain('![Save the trip](images/step-01.png)');
  expect(Array.from(files['images/step-01.png'].slice(0, 4))).toEqual([137, 80, 78, 71]);
  const gif = await readFile(await download(page, info, 2));
  expect(gif.subarray(0, 6).toString()).toBe('GIF89a');
  expect(gif.at(-1)).toBe(59);
  expect(gif.toString('hex').match(/21f90400/g)?.length).toBeGreaterThanOrEqual(4);
});
test('automated accessibility checks for editor and dialogs', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Check the engine-independent DOM in Chromium');
  await open(page);
  for (const selector of ['', '.main-actions .new', '.main-actions .primary']) {
    if (selector) await page.locator(selector).click();
    const audit = await new AxeBuilder({ page }).analyze();
    expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
    if (selector) await page.keyboard.press('Escape');
  }
});
