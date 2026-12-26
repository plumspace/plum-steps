import { useLayoutEffect, useState, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { Maximize, Minimize, MousePointerClick, SquareDashed } from 'lucide-react';
import { box, clamp, displayTitle, type Cover, type Step, type Point, type Lang } from './core.ts';
import { Icon, say } from './ui.tsx';

export type Mode = 'point' | 'cover';
type Props = {
  step: Step;
  lang: Lang;
  index: number;
  mode: Mode;
  expanded: boolean;
  expand: () => void;
  changeMode: (m: Mode) => void;
  change: (fields: Partial<Step>, key?: string) => void;
};

export function Overlay({ rect }: { rect: Cover }) {
  return (
    <span
      className="cover"
      style={{
        left: rect.x * 100 + '%',
        top: rect.y * 100 + '%',
        width: rect.w * 100 + '%',
        height: rect.h * 100 + '%',
      }}
    />
  );
}
export function Stage({ step, lang, index, mode, changeMode, change, expanded, expand }: Props) {
  const t = say(lang);
  const [draft, setDraft] = useState<Point | null>(null);
  const [rect, setRect] = useState<Cover | null>(null);
  const down = useRef<{ at: Point; id: number } | null>(null);
  const cover = mode === 'cover';
  const point = draft || step.point;
  const { w, h, src } = step.image;
  useLayoutEffect(() => {
    setDraft(null);
    setRect(null);
    down.current = null;
  }, [step.id, mode]);

  function xy(e: PointerEvent<HTMLDivElement>): Point {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    down.current = { at: xy(e), id: e.pointerId };
    if (!cover) setDraft(xy(e));
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (down.current?.id !== e.pointerId) return;
    if (cover) setRect(box(down.current.at, xy(e)));
    else setDraft(xy(e));
  }
  function reset() {
    down.current = null;
    setRect(null);
    setDraft(null);
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    if (down.current?.id !== e.pointerId) return;
    if (cover) {
      const area = box(down.current.at, xy(e));
      const size = e.currentTarget.getBoundingClientRect();
      if (area.w * size.width >= 2 && area.h * size.height >= 2)
        change({ covers: [...step.covers, area] });
    } else change({ point: xy(e) });
    reset();
  }
  function arrows(e: KeyboardEvent) {
    if (e.key === 'Escape' && down.current) {
      reset();
      e.stopPropagation();
      return;
    }
    if (cover || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    const px = e.shiftKey ? 10 : 1;
    const dx = e.key === 'ArrowLeft' ? -px : e.key === 'ArrowRight' ? px : 0;
    const dy = e.key === 'ArrowUp' ? -px : e.key === 'ArrowDown' ? px : 0;
    change(
      { point: { x: clamp((point?.x ?? 0.5) + dx / w), y: clamp((point?.y ?? 0.5) + dy / h) } },
      'nudge',
    );
  }
  const hint = cover
    ? t('Drag over details to hide them.', '가릴 영역을 드래그하세요.')
    : t(
        'Click anywhere on the image to move the hotspot.',
        '이미지를 클릭해 표시할 위치를 정하세요.',
      );
  return (
    <section
      className={'stage' + (expanded ? ' expanded' : '')}
      aria-label={t('Canvas', '편집 화면')}
    >
      <div className="canvas-top">
        <span className="size">
          {w} × {h}
        </span>
        <div className="toolbox">
          <button aria-pressed={!cover} onClick={() => changeMode('point')}>
            <MousePointerClick />
            {t('Hotspot', '클릭 위치')}
          </button>
          <button aria-pressed={cover} onClick={() => changeMode('cover')}>
            <SquareDashed />
            {t('Redact', '가리기')}
          </button>

          <Icon
            label={expanded ? t('Exit focus mode', '확대 종료') : t('Focus mode', '크게 보기')}
            onClick={expand}
          >
            {expanded ? <Minimize /> : <Maximize />}
          </Icon>
        </div>
      </div>
      <div className="workspace">
        <div
          className={'screen ' + mode}
          style={{
            width: `min(100cqw, ${(100 * w) / h}cqh)`,
            height: `min(100cqh, ${(100 * h) / w}cqw)`,
          }}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={reset}
          onLostPointerCapture={reset}
          onKeyDown={arrows}
          tabIndex={0}
          role="group"
          aria-label={hint}
        >
          <img src={src} alt={displayTitle(step.title, lang, index)} draggable="false" />
          {step.covers.map((r, i) => (
            <Overlay rect={r} key={i} />
          ))}
          {rect && <Overlay rect={rect} />}
          {point && (
            <span
              className="target"
              style={{ left: point.x * 100 + '%', top: point.y * 100 + '%' }}
            >
              <span className="pin" key={step.id}>
                {index + 1}
              </span>
            </span>
          )}
        </div>
      </div>
      <div className="canvas-bottom">
        <span>{hint}</span>
      </div>
    </section>
  );
}
