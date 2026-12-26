import type { Locator, Page } from 'playwright';
import { colors, MAX_SIDE, MAX_STEPS, MAX_TEXT, MAX_TITLE, type Lang, type Slide } from './core.ts';
import { guideHtml } from './export/html.ts';

export interface GuideOptions {
  title: string;
  lang?: Lang;
}
export interface StepOptions {
  title: string;
  description?: string;
  /** Visible target in the current viewport. No navigation or click is issued. */
  target?: Locator;
  /** Each locator must match exactly one visible element. */
  redact?: Locator[];
}

function text(value: string, max: number) {
  if (typeof value !== 'string' || value.length > max)
    throw new Error('Expected a string up to ' + max + ' characters');
  return value;
}
export function createGuide({ title, lang = 'en' }: GuideOptions) {
  if (lang !== 'en' && lang !== 'ko') throw new Error('Expected en or ko');
  text(title, MAX_TITLE);
  const slides: Slide[] = [];
  let capturing = false;
  return {
    async step(page: Page, options: StepOptions): Promise<void> {
      if (capturing) throw new Error('Await each step before starting the next one');
      if (slides.length >= MAX_STEPS) throw new Error('Too many steps');
      const name = text(options.title, MAX_TITLE);
      const description = text(options.description ?? '', MAX_TEXT);
      const viewport = page.viewportSize();
      if (!viewport || Math.max(viewport.width, viewport.height) > MAX_SIDE)
        throw new Error('Use a fixed viewport up to 1920 px per side');
      capturing = true;
      try {
        const mask = options.redact ?? [];
        for (const locator of mask) {
          if (
            locator.page() !== page ||
            (await locator.count()) !== 1 ||
            !(await locator.isVisible())
          ) {
            throw new Error('A redaction must match one visible element on this page');
          }
        }
        let point = null;
        if (options.target) {
          if (options.target.page() !== page) throw new Error('Use a target on the captured page');
          const bounds = await options.target.boundingBox({ timeout: 3000 });
          if (!bounds) throw new Error('Target is not visible');
          point = {
            x: (bounds.x + bounds.width / 2) / viewport.width,
            y: (bounds.y + bounds.height / 2) / viewport.height,
          };
          if (point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1)
            throw new Error('Scroll the target into view before taking a step');
        }
        const image = await page.screenshot({
          type: 'png',
          scale: 'css',
          mask,
          maskColor: '#20202b',
          animations: 'disabled',
          caret: 'hide',
        });
        slides.push({
          title: name,
          text: description,
          point,
          image: 'data:image/png;base64,' + image.toString('base64'),
        });
      } finally {
        capturing = false;
      }
    },
    html(): string {
      if (capturing || !slides.length)
        throw new Error('Finish capturing at least one step before exporting');
      return guideHtml({ format: 'plum-steps/1', title, lang, slides, accent: colors[0] });
    },
  };
}
