import { displayTitle, type DocumentData } from '../core.ts';

// This small player also runs in a file:// tab, completely separate from React.
const doc: DocumentData = JSON.parse(document.getElementById('plum-guide')!.textContent!);
const t = (en: string, ko: string) => (doc.lang === 'ko' ? ko : en);
document.documentElement.style.setProperty('--ink', doc.accent);
const get = (id: string) => document.getElementById(id)!;
const next = get('next') as HTMLButtonElement;
const prev = get('prev') as HTMLButtonElement;
const play = get('play') as HTMLButtonElement;
const slides = doc.slides;
let current = 0;
let clock = 0;
const title = displayTitle(doc.title, doc.lang);
document.title = title;
get('title').textContent = title;
get('print').textContent = t('Print / PDF', '인쇄 / PDF');
const dialog = get('inspect') as HTMLDialogElement;
const full = get('full') as HTMLImageElement;
get('zoom').textContent = t('Zoom', '확대');
get('zoom').onclick = async () => {
  const s = slides[current];
  stop();
  full.src = s.image;
  full.alt = displayTitle(s.title, doc.lang, current);
  dialog.setAttribute('aria-label', full.alt);
  dialog.showModal();
  try {
    await full.decode();
  } catch {
    return;
  }
  const pan = get('pan');
  const point = s.point ?? { x: 0.5, y: 0.5 };
  pan.scrollLeft = point.x * full.width - pan.clientWidth / 2;
  pan.scrollTop = point.y * full.height - pan.clientHeight / 2;
};
get('close').textContent = t('Close', '닫기');
get('close').onclick = () => dialog.close();
get('print').onclick = async () => {
  preparePrint();
  const pictures = Array.from(get('pages').querySelectorAll('img'));
  await Promise.allSettled(pictures.map((pic) => pic.decode()));
  window.print();
};
prev.textContent = t('Back', '이전');
const nav = get('steps');
const restart = t('Replay', '처음부터');
const forward = t('Next', '다음');
function buttonLabel() {
  play.textContent = clock ? t('Pause', '일시 정지') : t('Play', '자동 재생');
}
function stop() {
  window.clearTimeout(clock);
  clock = 0;
  buttonLabel();
}
function draw() {
  const item = slides[current];
  const title = displayTitle(item.title, doc.lang, current);
  const last = current === slides.length - 1;
  get('count').textContent = current + 1 + ' / ' + slides.length;
  get('caption').textContent = title;
  get('detail').textContent = item.text;
  get('detail').hidden = !item.text.trim();
  const photo = get('photo') as HTMLImageElement;
  photo.src = item.image;
  photo.alt = title;
  const pin = get('pin');
  pin.hidden = !item.point;
  if (item.point) {
    pin.setAttribute(
      'aria-label',
      current + 1 + '. ' + title + (slides.length === 1 ? '' : ' · ' + (last ? restart : forward)),
    );
    pin.textContent = String(current + 1);
    pin.style.left = item.point.x * 100 + '%';
    pin.style.top = item.point.y * 100 + '%';
  }
  prev.disabled = current === 0;
  next.textContent = last ? restart : forward;
  next.hidden = play.hidden = prev.hidden = slides.length === 1;
  if (slides.length === 1) pin.setAttribute('aria-disabled', 'true');
  for (const [i, button] of Array.from(nav.children).entries())
    button.setAttribute('aria-current', String(i === current));
}
function go(i: number, manual = true) {
  if (manual) stop();
  current = (i + slides.length) % slides.length;
  draw();
}
function tick() {
  const delay = Math.max(
    3000,
    Math.min(20000, (slides[current].text.length + 18) * (doc.lang === 'ko' ? 115 : 70)),
  );
  clock = window.setTimeout(() => {
    if (current === slides.length - 1) {
      stop();
      return;
    }
    go(current + 1, false);
    tick();
  }, delay);
  buttonLabel();
}
prev.onclick = () => go(current - 1);
next.onclick = get('pin').onclick = () => go(current + 1);
play.onclick = () => {
  if (clock) {
    stop();
    return;
  }
  if (current === slides.length - 1) go(0);
  tick();
};
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || dialog.open) return;
  if (e.key === 'ArrowLeft' && current > 0) go(current - 1);
  if (e.key === 'ArrowRight') go(current + 1);
  if (e.key === 'Home') go(0);
  if (e.key === 'End') go(slides.length - 1);
  if (e.key === 'Escape') stop();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
});
for (const [i, s] of slides.entries()) {
  const stepTitle = displayTitle(s.title, doc.lang, i);
  const button = document.createElement('button');
  button.onclick = () => go(i);
  button.title = i + 1 + '. ' + stepTitle;
  button.setAttribute('aria-label', button.title);
  nav.append(button);
}
// Build the long form only when printing, so normal playback decodes one slide.
function preparePrint() {
  if (get('pages').childElementCount) return;
  stop();
  const pages = get('pages');
  pages.replaceChildren();
  for (const [i, s] of slides.entries()) {
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = i + 1 + '. ' + displayTitle(s.title, doc.lang, i);
    const text = document.createElement('p');
    text.textContent = s.text;
    const figure = document.createElement('figure');
    const img = new Image();
    img.src = s.image;
    img.alt = heading.textContent;
    figure.append(img);
    if (s.point) {
      const badge = document.createElement('b');
      badge.style.left = s.point.x * 100 + '%';
      badge.style.top = s.point.y * 100 + '%';
      badge.textContent = String(i + 1);
      figure.append(badge);
    }
    section.append(heading, text, figure);
    pages.append(section);
  }
}
window.addEventListener('beforeprint', preparePrint);
window.addEventListener('afterprint', () => get('pages').replaceChildren());
draw();
buttonLabel();
