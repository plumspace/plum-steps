import { jsonText, marker, MAX_PROJECT_BYTES, type DocumentData } from '../core.ts';

export function guideHtml(data: DocumentData) {
  const out =
    '<!DOCTYPE html><html lang="' +
    data.lang +
    '"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">" +
    '<title>Plum Steps</title><link rel="icon" href="data:,"><style>' +
    __PLAYER_CSS__ +
    '</style></head>' +
    '<body><div id="shell"><header><h1 id="title"></h1><div class="tools"><button id="zoom"></button><button id="print"></button></div></header>' +
    '<main><div id="display"><figure><img id="photo" alt=""><button id="pin" hidden></button></figure></div>' +
    '<nav id="steps"></nav><footer><div aria-live="polite"><h2 id="caption"></h2><p id="detail"></p></div>' +
    '<div id="controls"><span id="count"></span><button id="play"></button><button id="prev"></button><button id="next"></button></div></footer></main>' +
    '<dialog id="inspect"><button id="close"></button><div id="pan" tabindex="0"><img alt="" id="full"></div></dialog><div id="pages"></div><noscript>Enable JavaScript to view this guide.</noscript></div>' +
    marker +
    jsonText(data) +
    '</script><script>' +
    __PLAYER__ +
    '</script></body></html>';
  if (new Blob([out]).size > MAX_PROJECT_BYTES) throw new Error('largeDoc');
  return out;
}
