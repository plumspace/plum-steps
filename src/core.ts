export type Lang = 'en' | 'ko';
export type Point = { x: number; y: number };
export type Cover = Point & { w: number; h: number };
export type Picture = { src: string; w: number; h: number };
export type Step = {
  id: string;
  title: string;
  text: string;
  image: Picture;
  point: Point | null;
  covers: Cover[];
};
export const colors = [
  '#d43711',
  '#1c62ce',
  '#087a67',
  '#c3395c',
  '#7441df',
  '#242332',
  '#ad5312',
] as const;
export type Accent = (typeof colors)[number];
export type Guide = { title: string; accent: Accent; steps: Step[] };
export type Slide = { title: string; text: string; image: string; point: Point | null };
export type DocumentData = {
  format: 'plum-steps/1';
  title: string;
  accent: Accent;
  slides: Slide[];
  lang: Lang;
};
export const MAX_STEPS = 48;
export const MAX_SIDE = 1920;
export const MAX_PROJECT_BYTES = 96 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 300;
export const MAX_VIDEO_BYTES = 512 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 32 * 1024 * 1024;
export const MAX_TITLE = 90;
export const MAX_TEXT = 600;
let sequence = 0;
export const newId = () => String(++sequence);
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
export const blankGuide = (): Guide => ({ title: '', accent: colors[0], steps: [] });
export const makeStep = (image: Picture): Step => ({
  id: newId(),
  title: '',
  text: '',
  image,
  point: null,
  covers: [],
});
export function box(a: Point, b: Point): Cover {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}
// Round outward so that partly selected pixels are covered too.
export function pixels(rect: Cover, width: number, height: number) {
  const x = Math.floor(rect.x * width),
    y = Math.floor(rect.y * height);
  return [
    x,
    y,
    Math.ceil((rect.x + rect.w) * width) - x,
    Math.ceil((rect.y + rect.h) * height) - y,
  ] as const;
}
export function reorder<T>(values: T[], from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= values.length || to >= values.length)
    return values;
  const next = values.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
export const shortTime = (t: number) =>
  Math.floor(t / 60) +
  ':' +
  (Math.floor(t) % 60).toString().padStart(2, '0') +
  '.' +
  (Math.floor(t * 10) % 10);
export function fileName(name: string) {
  const stem = name
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 65);
  return !stem || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(stem) ? 'plum-guide' : stem;
}
export function displayTitle(name: string, lang: Lang, index?: number) {
  return (
    name.trim() ||
    (index === undefined
      ? lang === 'ko'
        ? '제목 없는 가이드'
        : 'Untitled guide'
      : lang === 'ko'
        ? index + 1 + '단계'
        : 'Step ' + (index + 1))
  );
}

export function jsonText(value: DocumentData) {
  // 1.0 editors only accept the original six colors. Keep their closest
  // swatch as a fallback and store the new color as a narrow, optional hint.
  const serialized =
    value.accent === '#d43711'
      ? { ...value, accent: '#ad5312', hotspotColor: value.accent }
      : value;
  return JSON.stringify(serialized)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');
}
export function guideColor(
  data: Pick<DocumentData, 'accent'> & { hotspotColor?: unknown },
): Accent {
  return data.accent === '#ad5312' && data.hotspotColor === '#d43711' ? '#d43711' : data.accent;
}

export const marker = '<script id="plum-guide" type="application/json">';

// Parse inert text only. Never inject imported HTML or follow URLs contained in it.
export function parseDocument(html: string): DocumentData {
  const start = html.indexOf(marker);
  const end = html.indexOf('</script>', start + marker.length);
  const reject = (): never => {
    throw new Error('document');
  };
  if (start < 0 || end < 0 || html.length > MAX_PROJECT_BYTES) return reject();
  let data;
  try {
    data = JSON.parse(html.slice(start + marker.length, end));
  } catch {
    return reject();
  }
  const valid = (n: unknown) => typeof n === 'number' && n >= 0 && n <= 1;
  const field = (v: unknown, len: number) =>
    typeof v === 'string' && v.length <= len ? v : reject();
  if (
    data?.format !== 'plum-steps/1' ||
    !colors.includes(data.accent) ||
    !Array.isArray(data.slides) ||
    data.slides.length > MAX_STEPS ||
    !data.slides.length ||
    (data.lang !== 'ko' && data.lang !== 'en')
  )
    return reject();
  const slides = data.slides.map((s: Slide) => {
    if (
      typeof s?.image !== 'string' ||
      !/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(s.image) ||
      (s.point !== null && (!valid(s.point?.x) || !valid(s.point?.y)))
    )
      return reject();
    return {
      title: field(s.title, MAX_TITLE),
      text: field(s.text, MAX_TEXT),
      image: s.image,
      point: s.point === null ? null : { x: s.point.x, y: s.point.y },
    };
  });
  return {
    format: 'plum-steps/1',
    title: field(data.title, MAX_TITLE),
    accent: guideColor(data),
    lang: data.lang,
    slides,
  };
}
