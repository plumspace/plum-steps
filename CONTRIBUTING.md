# Contributing to Plum Steps

Try the example or a synthetic recording first. Please keep private recordings, customer screenshots, account details and real personal information out of issues, tests and pull requests. For a reproducible issue include your browser version, OS, the smallest synthetic input you can make and the expected result.

## Development

Use Node.js 24 and npm from the repository root.

```sh
npm ci --ignore-scripts
npx playwright install chromium firefox webkit
npm run check
npm run tour
```

On a minimal Linux runner, Playwright may also need its system dependencies. See [Playwright browser setup](https://playwright.dev/docs/browsers). `npm run dev` rebuilds once and serves the editor on the local loopback interface. Restart after edits. `npm test` runs the pure tests without a browser. `npm run build` writes the editor and Playwright helper to `dist/`. The tour script uses the built helper to produce both guides. Rerun it with `node scripts/tour.mjs --screenshots` to refresh the README screenshots too.

Use `npm run format:check` before submitting. Keep both languages in sync. If a change affects imports, masks or export, include an end-to-end test that opens the result and checks pixels or text. For detection changes, describe misses as well as successes. Use original fixtures with no private data and explain how to regenerate them. Disclose any material AI assistance and review the resulting diff.

## Where to start

- `src/scenes.ts` compares sampled frames. `src/media.ts` handles browser decoding, flattening and import.
- `src/App.tsx` coordinates editor state. `src/Stage.tsx` maps pointer positions to normalized coordinates.
- `src/export` holds the standalone viewer, print view, ZIP and GIF exports.
- `src/playwright.ts` is the build-time entry point for the optional Node helper.
- `scripts/build.mjs` embeds the fonts, art, styles, code and notices. The editor must work from a local file without requesting a server.

Please keep changes focused. A short issue describing a proposed new workflow is helpful before opening a large PR.
