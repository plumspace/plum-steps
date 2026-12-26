import { test, expect } from '@playwright/test';
import { createGuide } from '../dist/plum-steps.mjs';
import { parseDocument } from '../src/core.ts';

test('Playwright helper captures a masked CSS-pixel viewport and a normalized click location', async ({
  page,
}) => {
  await page.setViewportSize({ width: 600, height: 400 });
  await page.setContent(
    '<div style="position:absolute;left:0;top:0;width:100px;height:100px;background:#ace">Private</div><button style="position:absolute;top:150px;left:250px;width:100px;height:100px">Welcome</button>',
  );
  const guide = createGuide({ title: 'Test guide' });
  await guide.step(page, {
    title: 'First',
    description: 'First instruction',
    target: page.locator('button'),
    redact: [page.locator('div')],
  });
  const data = parseDocument(guide.html());
  expect(data.slides[0].point).toEqual({ x: 0.5, y: 0.5 });
  expect(guide.html()).not.toContain('Private');
  const pixel = await page.evaluate(async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas').getContext('2d')!;
    c.drawImage(img, 0, 0);
    return Array.from(c.getImageData(10, 10, 1, 1).data);
  }, data.slides[0].image);
  expect(pixel).toEqual([32, 32, 43, 255]);
  await expect(
    guide.step(page, { title: 'Missing mask', redact: [page.locator('section')] }),
  ).rejects.toThrow('redaction');
  expect(parseDocument(guide.html()).slides.length).toEqual(1);
});
