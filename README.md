<h1><img src="./src/assets/logo.svg" width="32" alt=""> Plum Steps</h1>

Turn a screen recording into a clickable guide you can send as **one HTML file**. Drop it back into the editor to change a step, even offline.

**[Open the editor](https://plumspace.github.io/plum-steps/)** · [Try a guide](https://plumspace.github.io/plum-steps/guide.html) · [Download the offline editor](https://github.com/plumspace/plum-steps/releases/latest/download/plum-steps.html) · [한국어](README.ko.md)

[![The Plum Steps editor with a numbered pointer on a motion study, editable instructions and a four-step filmstrip.](docs/editor.png)](https://plumspace.github.io/plum-steps/)

## Try it in a minute

1. Open the editor. Press Play under the photo, or move through the frames with the arrow keys. Choose **Edit example** and then **Preview** to try the reader.
2. Choose **Open files** on the start page, or **New guide** in the editor. Drop in a video, paste a screenshot or record a screen without sound. You can also [try the 8-second example](docs/motion.webm).
3. Review the proposed frames. Remove duplicates or pause the recording to add a missing step. Give each screen an instruction and click the image to set its target.
4. Drag **Redact** over private details. Check every screen, then **Export → Interactive HTML**. Open that file in a browser to play, zoom or print. Drop it back into the editor to update the guide.

[See the starting screen](docs/start.png). Nothing to sign up for or install. For offline use, download the editor and open it in a modern browser. To self-host, serve the same HTML file as `index.html`.

## What you get

| Output | Useful for | Included |
| --- | --- | --- |
| Interactive HTML | Onboarding, product demos, handovers | Click targets, keyboard navigation, autoplay, zoom, print and PDF via the browser |
| Markdown ZIP | GitHub, internal docs and wikis | A README and numbered PNGs with relative links |
| Animated GIF | README previews and release notes | Looping screenshots, markers and short titles with adjustable timing |

The editor looks for changes between stable screens. It does **not** recover click events or write instructions. Select **More steps** for smaller changes. Fast popovers, scrolling and animation can need manual corrections.

### Keep the source out of the handoff

Media is processed in the tab. No analytics, remote fonts or uploads. Exports contain the selected images and captions, not the recording, undo history or source filenames. Covers are baked into exported pixels, including when you reopen a guide. Check other steps and the text for anything sensitive. **There is no autosave.** Download your HTML before closing the tab.

Use up to 48 steps, recordings up to 5 minutes / 512 MiB, and PNG, JPEG or WebP images up to 32 MiB each. The longest side is limited to 1,920 px. Playback and recording formats depend on the browser. Prefer desktop Chromium for recording. Interactive HTML requires JavaScript and some email services block HTML attachments. Only open files from trusted sources. See [file format, limits and privacy](docs/format.md).

## Build from a Playwright test

[Download the standalone helper](https://github.com/plumspace/plum-steps/releases/latest/download/plum-steps.mjs) beside an existing Playwright test. The helper has no extra runtime dependencies. This example uses the Playwright test runner on Node.js 24.

```js
import { test } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { createGuide } from './plum-steps.mjs';

test('document an example', async ({ page }, info) => {
  await page.setContent('<button onclick="this.textContent=\'Saved\'">Save</button>');
  const guide = createGuide({ title: 'Save an item' });
  const button = page.getByRole('button');
  await guide.step(page, { title: 'Click Save', target: button });
  await button.click();
  await guide.step(page, { title: 'Check that the button says Saved' });
  await writeFile(info.outputPath('save.html'), guide.html());
});
```

Use a fixed viewport up to 1,920 px per side. Capture only settled states and check the result. `step` also accepts `description` and a `redact` array of locators. Each mask must match one visible element. Prefer synthetic data. The [English](https://plumspace.github.io/plum-steps/guide.html) and [Korean](https://plumspace.github.io/plum-steps/guide-ko.html) walkthroughs are built [with this helper](scripts/tour.mjs).

## Run from source

```sh
git clone https://github.com/plumspace/plum-steps.git
cd plum-steps
npm ci --ignore-scripts
npm run build
```

Open `dist/index.html` or run `npm run dev`. The build also creates `dist/plum-steps.mjs`. See [Contributing](CONTRIBUTING.md) for browser tests, project structure and tour generation.

Created by [Plum](https://github.com/plumspace) with OpenAI Codex assistance. The example uses Eadweard Muybridge’s [*The Horse in Motion* (1878)](https://www.loc.gov/item/97502309/) from the Library of Congress, Prints and Photographs Division, LC-DIG-ppmsca-06607. The sequence uses the first eleven photographs on the plate. The twelfth shows the horse standing. [MIT license](LICENSE). Bundled dependency notices are included in the editor.
