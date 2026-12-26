import { jsonText, marker, MAX_PROJECT_BYTES, type DocumentData } from '../core.ts';
import { typography } from '../typography.ts';

function icon(path: string) {
  return (
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    path +
    '"/></svg>'
  );
}
const shell = `<div id="shell">
<header><h1 id="title"></h1><div class="tools">
<button id="zoom">${icon('M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6')}<span></span></button>
<button id="print">${icon('M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1')}<span></span></button>
</div></header>
<main>
<div id="display"><figure><img id="photo" alt=""><button id="pin" hidden></button></figure></div>
<div class="reader">
<div class="progress"><span id="count"><b id="current"></b> / <span id="total"></span></span>
<button id="play">${icon('M6 3.5 20 12 6 20.5Z')}${icon('M6 4h4v16H6zM14 4h4v16h-4z')}<span></span></button></div>
<div class="copy" aria-live="polite" aria-atomic="true"><h2 id="caption"></h2><p id="detail"></p></div>
<div id="controls"><button id="prev">${icon('M20 12H4m7-7-7 7 7 7')}<span></span></button>
<button id="next"><span></span>${icon('M4 12h16m-7-7 7 7-7 7')}${icon('M4 11a8 8 0 1 1 2 7M4 4v7h7')}</button></div>
</div>
</main>
<nav id="steps"></nav>
<dialog id="inspect"><button id="close">${icon('M6 6l12 12M6 18 18 6')}<span></span></button><div id="pan" tabindex="0"><img alt="" id="full"></div></dialog>
<div id="pages"></div><noscript>Enable JavaScript to view this guide.</noscript></div>`;

export function guideHtml(data: DocumentData) {
  const hangul =
    data.lang === 'ko' ||
    /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/.test(
      data.title + data.slides.map((s) => s.title + s.text).join(''),
    );
  const out =
    '<!DOCTYPE html><html lang="' +
    data.lang +
    '"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'\">" +
    '<title>Plum Steps</title><link rel="icon" href="data:,"><style>' +
    typography(hangul) +
    __PLAYER_CSS__ +
    '</style></head><body>' +
    shell +
    marker +
    jsonText(data) +
    '</script><script>' +
    __PLAYER__ +
    '</script></body></html>';
  if (new Blob([out]).size > MAX_PROJECT_BYTES) throw new Error('largeDoc');
  return out;
}
