import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { parseDocument } from '../src/core.ts';

const app = pathToFileURL(resolve('dist/index.html')).href;
const movie = resolve('tests/fixtures/changes.webm');

test('split a VP9 recording and adjust frames manually', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium', 'Requires VP9 playback');
  await page.goto(app);
  await page.locator('.screen').waitFor();
  await page.locator('input[data-import]').setInputFiles(movie);
  const film = page.locator('.film');
  await expect(film.locator('button')).toHaveCount(4);
  await film.locator('button').nth(1).click();
  await expect(film.locator('[aria-pressed=true]')).toHaveCount(3);
  await page.locator('video').evaluate(async (video) => {
    const el = video as HTMLVideoElement;
    await new Promise<void>((res) => {
      el.onseeked = () => res();
      el.currentTime = 1.9;
    });
  });
  await page.locator('.video-tools button').click();
  await expect(film.locator('[aria-pressed=true]')).toHaveCount(4);
  await page.locator('.video-dialog .primary').click();
  await expect(page.locator('dialog')).toHaveCount(0);
  await expect(page.locator('.thumb')).toHaveCount(4);
  await expect(page.locator('.screen img')).toHaveJSProperty('naturalWidth', 640);
  await page.locator('.main-actions .primary').click();
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('dialog .primary').click(),
  ]);
  await dl.saveAs(info.outputPath('movie.html'));
  const html = await readFile(info.outputPath('movie.html'), 'utf8');
  const data = parseDocument(html);
  expect(html).not.toContain('changes.webm');
  expect(new Set(data.slides.map((s) => s.image)).size).toBe(4);
});
test('screen capture with a generated stream and no real screen access', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Requires MediaRecorder and canvas.captureStream');
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async () => {
        const c = document.createElement('canvas');
        c.width = 320;
        c.height = 180;
        const ctx = c.getContext('2d')!;
        const stream = c.captureStream(15);
        const start = performance.now();
        function draw() {
          ctx.fillStyle = performance.now() - start < 1050 ? 'orange' : 'teal';
          ctx.fillRect(0, 0, 320, 180);
          if (stream.active) requestAnimationFrame(draw);
        }
        draw();
        return stream;
      },
    });
  });
  await page.goto(app);
  await page.locator('.screen').waitFor();
  await page.locator('.main-actions .new').click();
  await page.locator('dialog .secondary').click();
  await page.locator('.recording .primary:enabled').waitFor();
  await page.waitForTimeout(2400);
  await page.locator('.recording .primary').click();
  await expect(page.locator('.film button')).toHaveCount(2, { timeout: 20000 });
  await page.locator('.video-dialog .primary').click();
  await expect(page.locator('.thumb')).toHaveCount(2);
});
