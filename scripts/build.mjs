import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const deps = ['react', 'react-dom', 'scheduler', 'lucide-react', 'fflate', 'gifenc'];
const notices = (
  await Promise.all(
    deps.map(async (id) => {
      const base = 'node_modules/' + id + '/';
      const pkg = JSON.parse(await readFile(base + 'package.json', 'utf8'));
      return (
        id +
        ' ' +
        pkg.version +
        '\n' +
        (await readFile(base + (id === 'gifenc' ? 'LICENSE.md' : 'LICENSE'), 'utf8')).trim()
      );
    }),
  )
).join('\n\n');
const license = await readFile('LICENSE', 'utf8');
async function bundle(path, define = {}) {
  const result = await build({
    entryPoints: [path],
    write: false,
    minify: true,
    bundle: true,
    charset: 'utf8',
    target: 'es2022',
    legalComments: 'none',
    loader: { '.woff2': 'dataurl', '.webp': 'dataurl', '.svg': 'dataurl' },
    define,
  });
  if (result.outputFiles.length !== 1) throw Error('The offline build must be self-contained');
  return result.outputFiles[0].text;
}
// Bundle unmodified local font files and their redistribution notices together.
async function typeface(css, notice) {
  const licence = await readFile('node_modules/' + notice, 'utf8');
  const text = (await bundle(css)) + '\n/*\n' + licence + '\n*/\n';
  if (/<\/style/i.test(text)) throw new Error('Unexpected closing tag in font');
  return JSON.stringify(text);
}
const typefaces = {
  __LATIN_CSS__: await typeface('src/latin.css', '@fontsource-variable/instrument-sans/LICENSE'),
  __HANGUL_CSS__: await typeface('src/hangul.css', 'pretendard/dist/LICENSE.txt'),
};
const [player, style, main, adaptive] = await Promise.all(
  ['src/export/view.ts', 'src/export/view.css', 'src/styles.css', 'src/responsive.css'].map(
    (path) => bundle(path),
  ),
);
const viewer = '/*\nPlum Steps viewer\n' + license + '*/\n' + player;
const js = await bundle('src/main.tsx', {
  'process.env.NODE_ENV': '"production"',
  __PLAYER__: JSON.stringify(viewer),
  __PLAYER_CSS__: JSON.stringify(style),
  __VERSION__: JSON.stringify(version),
  ...typefaces,
});
if (/<\/script/i.test(js) || /<\/style/i.test(main + adaptive))
  throw Error('Unexpected closing tag');
const helper = await build({
  entryPoints: ['src/playwright.ts'],
  write: false,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  bundle: true,
  define: {
    ...typefaces,
    __PLAYER__: JSON.stringify(viewer),
    __PLAYER_CSS__: JSON.stringify(style),
  },
  banner: {
    js:
      '// Plum Steps v' +
      version +
      ' · https://github.com/plumspace/plum-steps\n/*\n' +
      license +
      '*/',
  },
});
const icon =
  'data:image/svg+xml;base64,' + (await readFile('src/assets/logo.svg')).toString('base64');
const page = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; media-src blob:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; frame-src 'self' about:; base-uri 'none'; form-action 'none'">
<title>Plum Steps</title>
<meta name="description" content="Turn screen recordings and screenshots into interactive guides, Markdown and GIFs. Runs locally in your browser.">
<meta name="theme-color" content="#f9f8f4">
<link rel="icon" href="${icon}">
<style>${main}\n${adaptive}</style>
</head><body>
<div id="root"></div>
<noscript>Enable JavaScript to use Plum Steps. Media is processed on this device.</noscript>
<script>${js}</script>
<!--\n${(license + '\n' + notices).replaceAll('--', '- -')}\n-->
</body></html>`;
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', page);
await writeFile('dist/plum-steps.mjs', helper.outputFiles[0].contents);
console.log('Plum Steps ' + version + ' · dist/index.html · ' + Buffer.byteLength(page) + ' bytes');
if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT || 4173);
  createServer((req, res) => {
    if (req.url !== '/' && req.url !== '/index.html') {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(page);
  }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
}
