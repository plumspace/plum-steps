import { zipSync, strToU8 } from 'fflate';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import {
  clamp,
  displayTitle,
  fileName,
  type DocumentData,
  type Guide,
  type Lang,
} from '../core.ts';
import { canvas, image, portable } from '../media.ts';
import { guideHtml } from './html.ts';

export type Format = 'html' | 'markdown' | 'gif';
type Progress = (p: number) => void;
function mark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  n: number,
  accent: string,
  r: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.32;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.6, 0, 2 * Math.PI);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = Math.max(2, r * 0.15);
  ctx.strokeStyle = 'white';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'white';
  ctx.font = 'bold ' + r + 'px system-ui';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(String(n), 0, 0);
  ctx.restore();
}
function plain(s: string) {
  return s
    .replace(/[\\`*_{}[\]()#+\-.!|~]/g, '\\$&')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
function bytes(url: string) {
  const binary = atob(url.slice(url.indexOf(',') + 1));
  const result = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) result[i] = binary.charCodeAt(i);
  return result;
}
async function markdown(data: DocumentData, progress: Progress) {
  const files: Record<string, Uint8Array> = {};
  const lines = ['# ' + plain(displayTitle(data.title, data.lang)), ''];
  for (const [i, s] of data.slides.entries()) {
    const pic = await image(s.image);
    const { naturalWidth: w, naturalHeight: h } = pic;
    const ctx = canvas(w, h);
    ctx.drawImage(pic, 0, 0);
    if (s.point) {
      const r = Math.min(Math.max(10, Math.round(Math.max(w, h) * 0.017)), w / 3, h / 3);
      mark(
        ctx,
        clamp(s.point.x * w, r, w - r),
        clamp(s.point.y * h, r, h - r),
        i + 1,
        data.accent,
        r,
      );
    }
    const path = 'images/step-' + String(i + 1).padStart(2, '0') + '.png';
    const title = plain(displayTitle(s.title, data.lang, i));
    lines.push('## ' + (i + 1) + '. ' + title, '');
    if (s.text.trim()) lines.push(plain(s.text).replaceAll('\n', '  \n'), '');
    lines.push('![' + title + '](' + path + ')', '');
    files[path] = bytes(ctx.canvas.toDataURL('image/png'));
    progress((i + 1) / data.slides.length);
    await pause();
  }
  files['README.md'] = strToU8(lines.join('\n'));
  // PNGs are already compressed.
  const archive = zipSync(files, { level: 0 });
  return new Blob([archive as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
}
const pause = () => new Promise<void>((r) => setTimeout(r, 0));

async function gif(data: DocumentData, delay: number, progress: Progress) {
  const out = GIFEncoder();
  const first = await image(data.slides[0].image);
  const landscape = first.naturalWidth >= first.naturalHeight;
  const w = landscape ? 960 : 576;
  const h = landscape ? 640 : 900;
  const ctx = canvas(w, h, true);
  const available = h - 104;
  for (const [i, s] of data.slides.entries()) {
    const pic = await image(s.image);
    const scale = Math.min((w - 52) / pic.naturalWidth, available / pic.naturalHeight);
    const iw = Math.round(scale * pic.naturalWidth),
      ih = Math.round(scale * pic.naturalHeight);
    const x = Math.round((w - iw) / 2),
      y = 26 + Math.round((available - ih) / 2);
    ctx.fillStyle = '#f8f8f5';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(pic, x, y, iw, ih);
    if (s.point) mark(ctx, x + iw * s.point.x, y + ih * s.point.y, i + 1, data.accent, 17);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, h - 64, w, 64);
    ctx.fillStyle = data.accent;
    ctx.fillRect(0, h - 64, (w * (i + 1)) / data.slides.length, 4);
    ctx.fillStyle = '#1c1c19';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = 'bold 23px Instrument, Pretendard, system-ui';
    const title = displayTitle(s.title, data.lang, i);
    let fit = title;
    while (fit && ctx.measureText(fit + '…').width > w - 150) fit = fit.slice(0, -1);
    ctx.fillText(fit === title ? fit : fit + '…', 26, h - 29);
    ctx.textAlign = 'right';
    ctx.fillStyle = data.accent;
    ctx.font = '600 20px Instrument, Pretendard, system-ui';
    ctx.fillText(i + 1 + ' / ' + data.slides.length, w - 26, h - 29);
    const raw = ctx.getImageData(0, 0, w, h).data;
    const palette = quantize(raw, 256);
    out.writeFrame(applyPalette(raw, palette), w, h, { palette, delay, repeat: 0 });
    progress((i + 1) / data.slides.length);
    await pause();
  }
  out.finish();
  return new Blob([out.bytes()], { type: 'image/gif' });
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function exportFile(
  guide: Guide,
  lang: Lang,
  format: Format,
  delay: number,
  progress: Progress,
) {
  const data = await portable(guide, lang, (p) => progress(p * 0.25));
  const stem = fileName(guide.title);
  const report = (p: number) => progress(0.25 + 0.75 * p);
  if (format === 'html')
    download(new Blob([guideHtml(data)], { type: 'text/html;charset=utf-8' }), stem + '.html');
  else if (format === 'markdown') download(await markdown(data, report), stem + '.zip');
  else download(await gif(data, delay, report), stem + '.gif');
  progress(1);
}
