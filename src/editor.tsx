import { useEffect, useState, useRef, useLayoutEffect } from 'react';
import {
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  ImagePlus,
  RotateCcw,
  Layers,
  MoreHorizontal,
  ChevronDown,
  PencilLine,
} from 'lucide-react';
import {
  displayTitle,
  MAX_STEPS,
  MAX_TITLE,
  MAX_TEXT,
  type Lang,
  type Step,
  type Guide,
  type Accent,
} from './core.ts';
import { Overlay, type Mode } from './Stage.tsx';
import { Icon, Palette, say } from './ui.tsx';
import { two } from './Start.tsx';

type RailProps = {
  guide: Guide;
  lang: Lang;
  index: number;
  select: (i: number) => void;
  add: () => void;
  move: (from: number, to: number) => void;
};
export function Rail({ guide, lang, index, select, add, move }: RailProps) {
  const selected = useRef<HTMLButtonElement>(null);
  const drag = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const t = say(lang);
  useLayoutEffect(() => {
    const el = selected.current;
    const area = el?.parentElement;
    if (!el || !area) return;
    const reveal = () => {
      if (el.offsetLeft - 4 < area.scrollLeft) area.scrollLeft = el.offsetLeft - 8;
      else if (el.offsetLeft + el.offsetWidth + 4 > area.scrollLeft + area.clientWidth)
        area.scrollLeft = el.offsetLeft + el.offsetWidth - area.clientWidth + 8;
    };
    reveal();
    // A resize may change both the strip and the thumbnail width.
    const observer = new ResizeObserver(reveal);
    observer.observe(area);
    observer.observe(el);
    return () => observer.disconnect();
  }, [guide.steps[index].id, index, guide.steps.length]);
  return (
    <section className="rail" aria-label={t('Steps', '단계')}>
      <div className="strip">
        {guide.steps.map((s, i) => (
          <button
            key={s.id}
            title={displayTitle(s.title, lang, i)}
            className={'thumb' + (index === i ? ' selected' : '') + (over === i ? ' over' : '')}
            ref={i === index ? selected : null}
            aria-current={i === index ? 'step' : undefined}
            onClick={() => select(i)}
            draggable
            onDragStart={(e) => {
              drag.current = i;
              e.dataTransfer.setData('text/plain', String(i));
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragEnd={() => {
              drag.current = null;
              setOver(null);
            }}
            onDragOver={(e) => {
              if (drag.current !== null) {
                e.preventDefault();
                setOver(i);
              }
            }}
            onDrop={(e) => {
              if (drag.current !== null) {
                e.preventDefault();
                move(drag.current, i);
                setOver(null);
                drag.current = null;
              }
            }}
          >
            <span className="thumbnail">
              <span
                style={{
                  aspectRatio: s.image.w + '/' + s.image.h,
                  height: 'min(100%, ' + (100 * s.image.h) / s.image.w + 'cqw)',
                }}
              >
                <img src={s.image.src} alt="" draggable={false} />
                {s.covers.map((r, j) => (
                  <Overlay key={j} rect={r} />
                ))}
                {s.point && (
                  <span
                    className="mini-pin"
                    style={{ left: s.point.x * 100 + '%', top: s.point.y * 100 + '%' }}
                  />
                )}
              </span>
            </span>
            <span className="thumb-title">
              <b>{two(i + 1)}</b>
              <span>{displayTitle(s.title, lang, i)}</span>
            </span>
          </button>
        ))}

        <button
          className="more-steps"
          disabled={guide.steps.length >= MAX_STEPS}
          onClick={add}
          aria-label={t('Add steps', '단계 추가')}
          title={t('Add steps', '단계 추가')}
        >
          <Plus />
          <span>{t('Add', '추가')}</span>
        </button>
      </div>
    </section>
  );
}

type Props = {
  lang: Lang;
  guide: Guide;
  index: number;
  mode: Mode;
  select: (i: number) => void;
  change: (patch: Partial<Step>, key?: string) => void;
  color: (c: Accent) => void;
  copy: () => void;
  remove: () => void;
  replace: () => void;
  all: () => void;
  move: (from: number, to: number) => void;
};
export function Inspector({
  lang,
  guide,
  index,
  mode,
  change,
  select,
  color,
  copy,
  remove,
  move,
  all,
  replace,
}: Props) {
  const t = say(lang);
  const s = guide.steps[index];
  const total = guide.steps.length;
  const [panel, setPanel] = useState<'more' | 'dot' | null>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLTextAreaElement>(null);
  const shell = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const els = [text.current!, heading.current!];
    const resize = () => {
      for (const el of els) {
        el.style.height = 'auto';
        el.style.height = el.scrollHeight + 2 + 'px';
      }
    };
    resize();
    const container = shell.current!;
    let width = container.clientWidth;
    let pending = 0;
    const observer = new ResizeObserver(() => {
      if (width !== container.clientWidth) {
        width = container.clientWidth;
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(resize);
      }
    });
    observer.observe(container);
    document.fonts.ready.then(resize);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(pending);
    };
  }, [s.id, s.title, s.text, lang]);
  useEffect(() => setPanel(null), [index, mode, s.id]);
  useLayoutEffect(() => {
    if (panel) shell.current?.querySelector('.flyout')?.scrollIntoView({ block: 'nearest' });
  }, [panel]);
  useEffect(() => {
    if (!panel) return;
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setPanel(null);
    }
    function outside(e: Event) {
      if (!(e.target as HTMLElement).closest?.('.tool-options')) setPanel(null);
    }
    window.addEventListener('keydown', escape);
    window.addEventListener('pointerdown', outside);
    return () => {
      window.removeEventListener('keydown', escape);
      window.removeEventListener('pointerdown', outside);
    };
  }, [panel]);
  const previous = t('Previous step', '이전 단계'),
    next = t('Next step', '다음 단계');
  const hasCover = mode === 'cover' || s.covers.length > 0;
  return (
    <section className="inspector" ref={shell} aria-label={t('Step details', '단계 편집')}>
      <div className="story">
        <div className="story-head row">
          <span className="step-index">
            <b>{two(index + 1)}</b>
            <i>/</i>
            {two(total)}
          </span>
          <div className="actions">
            <Icon label={previous} onClick={() => select(index - 1)} disabled={index === 0}>
              <ChevronLeft />
            </Icon>
            <Icon label={next} onClick={() => select(index + 1)} disabled={index === total - 1}>
              <ChevronRight />
            </Icon>
          </div>
        </div>
        <div className="writing">
          <label className="field headline">
            <span>{t('Title', '제목')}</span>
            <textarea
              rows={1}
              maxLength={MAX_TITLE}
              className="step-title"
              ref={heading}
              value={s.title}
              onChange={(e) => change({ title: e.target.value.replace(/[\r\n]+/g, ' ') }, 'title')}
              placeholder={t('Add a title', '제목 입력')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  text.current?.focus();
                }
              }}
            />
            <PencilLine size={16} aria-hidden="true" />
          </label>
          <label className="field description">
            <span>{t('Description', '설명')}</span>
            <textarea
              rows={1}
              maxLength={MAX_TEXT}
              className="step-description"
              ref={text}
              value={s.text}
              onChange={(e) => change({ text: e.target.value }, 'text')}
              placeholder={t('Add an instruction…', '이 단계에서 할 일을 적어 주세요.')}
            />
          </label>
        </div>
        <div className="options row">
          <div className="tool-options">
            <button
              className="spot-options"
              aria-expanded={panel === 'dot'}
              onClick={() => setPanel(panel === 'dot' ? null : 'dot')}
            >
              <span />
              {t('Hotspot', '클릭 표시')}
              <ChevronDown size={14} />
            </button>
            {panel === 'dot' && (
              <div className="flyout dots">
                <h2>{t('Guide color', '가이드 전체 색상')}</h2>
                <Palette
                  lang={lang}
                  value={guide.accent}
                  change={(a) => {
                    color(a);
                    setPanel(null);
                  }}
                />
                <button
                  onClick={() => {
                    change({ point: s.point ? null : { x: 0.5, y: 0.5 } });
                    setPanel(null);
                  }}
                >
                  {s.point ? t('Remove hotspot', '표시 지우기') : t('Add hotspot', '표시 추가')}
                </button>
              </div>
            )}
          </div>
          <div className="actions">
            <Icon
              label={t('Duplicate step', '단계 복제')}
              disabled={total >= MAX_STEPS}
              onClick={copy}
            >
              <Copy size={17} />
            </Icon>
            <Icon className="danger" label={t('Delete step', '단계 삭제')} onClick={remove}>
              <Trash2 size={17} />
            </Icon>
            <div className="tool-options">
              <Icon
                label={t('Step options', '단계 설정')}
                aria-expanded={panel === 'more'}
                onClick={() => setPanel(panel === 'more' ? null : 'more')}
              >
                <MoreHorizontal />
              </Icon>
              {panel === 'more' && (
                <div className="flyout edit-menu">
                  <button
                    onClick={() => {
                      replace();
                      setPanel(null);
                    }}
                  >
                    <ImagePlus />
                    {t('Replace image', '이미지 교체')}
                  </button>
                  <button disabled={!index} onClick={() => move(index, index - 1)}>
                    <ArrowLeft />
                    {t('Move earlier', '앞으로 이동')}
                  </button>
                  <button disabled={index + 1 === total} onClick={() => move(index, index + 1)}>
                    <ArrowRight />
                    {t('Move later', '뒤로 이동')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        {hasCover && (
          <div className="redactions">
            <h2>
              {t('Redactions', '가린 영역')} <span>{s.covers.length}</span>
            </h2>
            {s.covers.length > 0 ? (
              <>
                <div className="actions">
                  <button onClick={() => change({ covers: s.covers.slice(0, -1) })}>
                    <RotateCcw size={14} />
                    {t('Remove last cover', '마지막 영역 지우기')}
                  </button>
                  <button disabled={total === 1} onClick={all}>
                    <Layers size={14} />
                    {t('Apply covers to all', '전체에 적용')}
                  </button>
                </div>
                <small>
                  {t('Check the position on each screen.', '화면마다 위치가 맞는지 확인하세요.')}
                </small>
              </>
            ) : (
              <small>
                {t('Drag over the area to hide it.', '이미지에서 가릴 부분을 드래그하세요.')}
              </small>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
