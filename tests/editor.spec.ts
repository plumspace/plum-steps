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
  await page.locator('.try-sample').waitFor();
  if ((await page.locator('html').getAttribute('lang')) === 'ko')
    await page.locator('.lang').click();
  await page.locator('.try-sample').click();
  await expect(page.locator('.step-title')).toHaveValue('Look at the second frame');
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
  await page.locator('.step-title').fill('First step');
  await page.locator('.step-description').fill('First line\nSecond line');
  await page.locator('.spot-options').click();
  await page.getByRole('button', { name: 'Teal' }).click();
  await page.locator('.screen').click({ position: { x: 40, y: 70 } });
  await page.locator('.main-actions .secondary').click();
  const frame = page.frameLocator('iframe');
  await expect(frame.locator('#caption')).toHaveText('First step');
  await frame.locator('#pin').click();
  await expect(frame.locator('#count')).toHaveText('02 / 04');
  await page.keyboard.press('Escape');
  await expect(page.locator('.preview-dialog')).toHaveCount(0);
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
  await expect(view.locator('#count')).toHaveText('01 / 04');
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
  await expect(page.locator('.step-title')).toHaveValue('First step');
  await expect(page.locator('.history button').first()).toBeDisabled();
  await expect(page.locator('.step-description')).toHaveValue('First line\nSecond line');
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
  await page.getByLabel('Step options').click();
  await page.getByRole('button', { name: 'Move later' }).click();
  await expect(page.locator('.thumb').nth(1)).toHaveText('02All four hooves are off the ground');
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
  await expect(page.locator('.step-title')).toHaveValue('');
  await page.locator('.thumb').last().click();
  await expect(page.locator('.screen img')).toHaveJSProperty('naturalHeight', 900);
  await page.locator('.step-title').fill('Portrait');
  await page.locator('input[type=file]:not([multiple])').setInputFiles({
    name: 'new.png',
    mimeType: 'image/png',
    buffer: Buffer.from(images[0], 'base64'),
  });
  await expect(page.locator('.screen img')).toHaveJSProperty('naturalHeight', 450);
  await expect(page.locator('.step-title')).toHaveValue('Portrait');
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
    await expect(page.locator('.step-title')).toHaveValue('두 번째 사진을 보세요');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width + 1,
    );
    await page.locator('.lang').click();
    await expect(page.locator('.step-title')).toHaveValue('Look at the second frame');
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
  expect(strFromU8(files['README.md'])).toContain(
    '![Look at the second frame](images/step-01.png)',
  );
  expect(Array.from(files['images/step-01.png'].slice(0, 4))).toEqual([137, 80, 78, 71]);
  const gif = await readFile(await download(page, info, 2));
  expect(gif.subarray(0, 6).toString()).toBe('GIF89a');
  expect(gif.at(-1)).toBe(59);
  expect(gif.toString('hex').match(/21f90400/g)?.length).toBeGreaterThanOrEqual(4);
});
test('automated accessibility checks for editor and dialogs', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Check the engine-independent DOM in Chromium');
  await open(page);
  for (const selector of [
    '',
    '.spot-options',
    '.toolbox button:nth-child(2)',
    '.main-actions .new',
    '.main-actions .primary',
  ]) {
    if (selector) await page.locator(selector).click();
    const audit = await new AxeBuilder({ page }).analyze();
    expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
    if (selector) await page.keyboard.press('Escape');
  }
});

test('start page sequence, return to a draft and append from the rail', async ({ page }) => {
  await page.goto(app);
  const initial = page.locator('.frames button[aria-pressed=true]');
  await expect(initial).toHaveAccessibleName('Frame 7');
  await initial.focus();
  await page.keyboard.press('ArrowRight');
  await expect(initial).toHaveAccessibleName('Frame 8');
  await page.keyboard.press('Home');
  await expect(initial).toHaveAccessibleName('Frame 1');
  await page.locator('.hero-print').click();
  await expect(page.locator('.play-frames')).toHaveAccessibleName('Pause sequence');
  await expect(initial).not.toHaveAccessibleName('Frame 1');
  await page.locator('.play-frames').click();
  await page.locator('.frames button').nth(4).click();
  await expect(initial).toHaveAccessibleName('Frame 5');
  await page.locator('.try-sample').click();
  await page.locator('.more-steps').click();
  const image = await page.locator('.thumbnail img').nth(2).getAttribute('src');
  await page.locator('input[data-import]').setInputFiles({
    name: 'another.' + image!.split('/')[1].split(';')[0],
    mimeType: image!.slice(5, image!.indexOf(';')),
    buffer: Buffer.from(image!.split(',')[1], 'base64'),
  });
  await expect(page.locator('.thumb')).toHaveCount(5);
  await page.locator('.step-title').fill('My own step');
  await page.locator('.step-title').press('Enter');
  await expect(page.locator('.step-description')).toBeFocused();
  await page.locator('.bar h1 button').click();
  await page.locator('.resume button').first().click();
  await expect(page.locator('.step-title')).toHaveValue('My own step');
  await expect(page.locator('.thumb')).toHaveCount(5);
});

test('the start page and reader stay within the viewport', async ({
  page,
  context,
  browserName,
}, info) => {
  await page.goto(app);
  await page.locator('.try-sample').waitFor();
  if (browserName === 'chromium') {
    const audit = await new AxeBuilder({ page }).analyze();
    expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  }
  for (const width of [320, 390, 701, 820, 915, 1440]) {
    await page.setViewportSize({ width, height: 780 });
    for (let i = 0; i < 2; i++) {
      await page.locator('.lang').click();
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width + 1,
      );
    }
  }
  await page.locator('.try-sample').click();
  const file = await download(page, info);
  const view = await context.newPage();
  await view.goto(pathToFileURL(file).href);
  for (const width of [320, 390, 701, 820, 915, 1440]) {
    await view.setViewportSize({ width, height: 780 });
    await view.locator('#steps button').last().click();
    await expect(view.locator('#steps [aria-current=step]')).toContainText('Read the sequence');
    expect(await view.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width + 1,
    );
    await view.locator('#next').click();
    await expect(view.locator('#caption')).toHaveText('Look at the second frame');
  }
});

test('single screenshot stays editable after the last step is removed and undone', async ({
  page,
  context,
}, info) => {
  await page.goto(app);
  const [picker] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.locator('.choose').click(),
  ]);
  await picker.setFiles('src/assets/sallie.webp');
  await page.locator('.step-title').fill('A single step');
  await page.getByLabel('Delete step').click();
  await expect(page.locator('.start')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.step-title')).toHaveValue('A single step');
  const file = await download(page, info);
  const view = await context.newPage();
  await view.goto(pathToFileURL(file).href);
  await expect(view.locator('#caption')).toHaveText('A single step');
  for (const id of ['play', 'controls', 'pin', 'detail', 'steps'])
    await expect(view.locator('#' + id)).toBeHidden();
  await expect(view.locator('#photo')).toBeVisible();
});

test('the filmstrip scrolls independently and follows the selected frame across resizes', async ({
  page,
}) => {
  await open(page);
  for (let i = 0; i < 11; i++) await page.getByLabel('Duplicate step').click();
  const selected = page.locator('.thumb.selected');
  for (const width of [1366, 390, 1024, 320, 1440]) {
    await page.setViewportSize({ width, height: 780 });
    await expect
      .poll(() =>
        selected.evaluate((thumb) => {
          const strip = thumb.parentElement!.getBoundingClientRect();
          const box = thumb.getBoundingClientRect();
          return (
            strip.left >= 0 &&
            strip.right <= innerWidth &&
            box.left >= strip.left &&
            box.right <= strip.right
          );
        }),
      )
      .toBe(true);
    expect(
      await page.locator('.app').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  }
  await page.locator('.thumb').first().click();
  await expect(selected).toHaveAttribute('title', 'Look at the second frame');
  await expect(page.locator('.bar')).toBeInViewport({ ratio: 0.99 });
});
