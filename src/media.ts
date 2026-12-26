import {
  MAX_IMAGE_BYTES,
  MAX_PROJECT_BYTES,
  MAX_SIDE,
  MAX_VIDEO_SECONDS,
  makeStep,
  parseDocument,
  pixels,
  MAX_STEPS,
  type Picture,
  type Guide,
  type Step,
  type DocumentData,
  type Lang,
} from './core.ts';
import { sampleTimes, type Frame } from './scenes.ts';

export function canvas(w: number, h: number, read = false) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const ctx = el.getContext('2d', { alpha: false, willReadFrequently: read });
  if (!ctx) throw new Error('memory');
  return ctx;
}

export function image(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('image'));
    el.src = src;
  });
}

export function snapshot(source: HTMLImageElement | HTMLVideoElement, max = MAX_SIDE): Picture {
  const [width, height] =
    source instanceof HTMLVideoElement
      ? [source.videoWidth, source.videoHeight]
      : [source.naturalWidth, source.naturalHeight];
  if (!width || !height || width * height > 64_000_000) throw new Error('image');
  const scale = Math.min(1, max / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale)),
    h = Math.max(1, Math.round(height * scale));
  const ctx = canvas(w, h);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  return picture(ctx);
}

export function picture(ctx: CanvasRenderingContext2D, lossless = false): Picture {
  const src = lossless
    ? ctx.canvas.toDataURL('image/png')
    : ctx.canvas.toDataURL('image/webp', 0.95);
  if (src === 'data:,') throw new Error('memory');
  return { src, w: ctx.canvas.width, h: ctx.canvas.height };
}

// Some native pickers (notably WebKit on Windows) leave WebP's MIME type empty.
function imageType(file: File) {
  if (file.type && file.type !== 'application/octet-stream') return file.type;
  if (/\.webp$/i.test(file.name)) return 'image/webp';
  if (/\.png$/i.test(file.name)) return 'image/png';
  if (/\.jpe?g$/i.test(file.name)) return 'image/jpeg';
  return '';
}
export async function loadImage(file: File) {
  if (file.size > MAX_IMAGE_BYTES) throw new Error('largeImage');
  const type = imageType(file);
  if (!type.startsWith('image/')) throw new Error('media');
  if (!/^image\/(jpeg|png|webp)$/.test(type)) throw new Error('image');
  const url = URL.createObjectURL(file.type === type ? file : file.slice(0, file.size, type));
  try {
    return snapshot(await image(url));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function openGuide(file: File): Promise<Guide> {
  if (file.size > MAX_PROJECT_BYTES) throw new Error('largeDoc');
  const doc = parseDocument(await file.text());
  const steps: Step[] = [];
  for (const slide of doc.slides) {
    const img = await image(slide.image);
    if (
      !img.naturalWidth ||
      !img.naturalHeight ||
      Math.max(img.naturalWidth, img.naturalHeight) > MAX_SIDE
    )
      throw new Error('document');
    // Re-encode imported media. Neither metadata nor trailing bytes from an
    // externally modified file can pass through to a newly exported guide.
    const ctx = canvas(img.naturalWidth, img.naturalHeight);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, img.naturalWidth, img.naturalHeight);
    ctx.drawImage(img, 0, 0);
    const clean = picture(ctx, slide.image.startsWith('data:image/png'));
    steps.push({ ...makeStep(clean), title: slide.title, text: slide.text, point: slide.point });
  }
  return { title: doc.title, accent: doc.accent, steps };
}

export async function flatten(step: Step): Promise<Picture> {
  const { image: img, covers } = step;
  if (!covers.length) return img;
  const ctx = canvas(img.w, img.h);
  ctx.drawImage(await image(img.src), 0, 0);
  ctx.fillStyle = '#20202b';
  for (const rect of covers) ctx.fillRect(...pixels(rect, img.w, img.h));
  return picture(ctx, true);
}

export async function portable(
  guide: Guide,
  lang: Lang,
  progress?: (p: number) => void,
): Promise<DocumentData> {
  if (!guide.steps.length || guide.steps.length > MAX_STEPS) throw new Error('limit');
  const slides = [];
  for (const step of guide.steps) {
    const { title, text, point } = step;
    const clean = await flatten(step);
    slides.push({ title, text, point, image: clean.src });
    progress?.(slides.length / guide.steps.length);
  }
  return { format: 'plum-steps/1', title: guide.title, accent: guide.accent, lang, slides };
}

function nextEvent(
  video: HTMLVideoElement,
  event: string,
  signal: AbortSignal,
  trigger: () => void,
) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    function clean() {
      clearTimeout(timer);
      video.removeEventListener(event, ok);
      video.removeEventListener('error', fail);
      signal.removeEventListener('abort', abort);
    }
    function ok() {
      clean();
      resolve();
    }
    function fail() {
      clean();
      reject(new Error('video'));
    }
    function abort() {
      clean();
      reject(signal.reason);
    }
    const timer = window.setTimeout(fail, 15000);
    video.addEventListener(event, ok);
    video.addEventListener('error', fail);
    signal.addEventListener('abort', abort, { once: true });
    try {
      trigger();
    } catch {
      fail();
    }
  });
}

export async function ready(video: HTMLVideoElement, url: string, signal: AbortSignal) {
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  await nextEvent(video, 'loadeddata', signal, () => {
    video.src = url;
    video.load();
  });
  // MediaRecorder WebM files may omit duration until the first seek.
  if (!Number.isFinite(video.duration)) {
    await nextEvent(video, 'seeked', signal, () => {
      video.currentTime = 1e7;
    });
  }
  const d = video.duration;
  if (!Number.isFinite(d) || d <= 0 || !video.videoWidth) throw new Error('video');
  if (d > MAX_VIDEO_SECONDS + 0.05) throw new Error('duration');
  return d;
}

export async function seek(video: HTMLVideoElement, t: number, signal: AbortSignal) {
  signal.throwIfAborted();
  if (Math.abs(video.currentTime - t) < 0.00001 && video.readyState >= 2 && !video.seeking) return;
  await nextEvent(video, 'seeked', signal, () => {
    video.currentTime = t;
  });
}

export async function scan(
  video: HTMLVideoElement,
  signal: AbortSignal,
  progress: (p: number) => void,
) {
  const times = sampleTimes(video.duration);
  const ctx = canvas(128, 72, true);
  const frames: Frame[] = [];
  for (const time of times) {
    await seek(video, time, signal);
    ctx.drawImage(video, 0, 0, 128, 72);
    frames.push({ time, data: ctx.getImageData(0, 0, 128, 72).data });
    progress(frames.length / times.length);
  }
  return frames;
}

export async function extract(
  video: HTMLVideoElement,
  times: number[],
  signal: AbortSignal,
  progress: (p: number) => void,
) {
  const steps: Step[] = [];
  for (const time of times) {
    await seek(video, time, signal);
    steps.push(makeStep(snapshot(video)));
    progress(steps.length / times.length);
  }
  return steps;
}
