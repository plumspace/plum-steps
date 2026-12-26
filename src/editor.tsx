import { useEffect, useRef, useState } from 'react';
import {
  ImagePlus,
  ArrowDown,
  ArrowUp,
  CircleHelp,
  Copy,
  EyeOff,
  GripVertical,
  Languages,
  Layers,
  LockKeyhole,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  displayTitle,
  MAX_STEPS,
  MAX_TEXT,
  MAX_TITLE,
  type Accent,
  type Guide,
  type Lang,
  type Step,
} from './core.ts';
import { Icon, Palette, project, say } from './ui.tsx';
import { Overlay, type Mode } from './Stage.tsx';

type RailProps = {
  guide: Guide;
  lang: Lang;
  index: number;
  select: (i: number) => void;
  add: () => void;
  move: (a: number, b: number) => void;
  language: () => void;
  help: () => void;
};
export function Rail({ guide, lang, index, select, add, move, language, help }: RailProps) {
  const selected = useRef<HTMLButtonElement>(null);
  const t = say(lang);
  const drag = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => {
    selected.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [index, guide.steps.length]);
  return (
    <aside className="rail" aria-label={t('Guide steps', '가이드 단계')}>
      <div className="rail-head row">
        <h2>
          {t('Steps', '단계')} <span>{guide.steps.length}</span>
        </h2>
        <Icon label={t('Add steps', '단계 추가')} onClick={add}>
          <Plus />
        </Icon>
      </div>
      <div className="strip">
        {guide.steps.map((s, i) => (
          <button
            key={s.id}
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
              <b>{i + 1}</b>
              <span>{displayTitle(s.title, lang, i)}</span>
              <GripVertical size={15} />
            </span>
          </button>
        ))}
        <button className="more-steps" onClick={add}>
          <Plus />
          {t('Add steps', '단계 추가')}
        </button>
      </div>
      <div className="rail-foot">
        <button className="lang" title={t('Switch to Korean', '영어로 전환')} onClick={language}>
          <Languages />
          {t('한국어', 'English')}
        </button>
        <a
          className="icon"
          title="GitHub"
          aria-label="GitHub"
          href={project}
          target="_blank"
          rel="noreferrer"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.3c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.3 1.8 1.3 1.1 1.9 2.8 1.4 3.5 1.1.1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.3-3.3-.1-.3-.6-1.6.1-3.3 0 0 1-.3 3.4 1.3a12 12 0 0 1 6 0c2.3-1.6 3.3-1.3 3.3-1.3.7 1.7.2 3 .1 3.3.8.9 1.3 2 1.3 3.3 0 4.6-2.8 5.6-5.5 5.9.5.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A12 12 0 0 0 12 .3Z" />
          </svg>
        </a>
        <Icon label={t('Help', '도움말')} onClick={help}>
          <CircleHelp />
        </Icon>
      </div>
    </aside>
  );
}
type InspectorProps = {
  lang: Lang;
  guide: Guide;
  index: number;
  mode: Mode;
  change: (p: Partial<Step>, key?: string) => void;
  color: (value: Accent) => void;
  copy: () => void;
  remove: () => void;
  replace: () => void;
  move: (from: number, to: number) => void;
  all: () => void;
};
export function Inspector({
  lang,
  guide,
  index,
  mode,
  change,
  color,
  copy,
  remove,
  replace,
  move,
  all,
}: InspectorProps) {
  const s = guide.steps[index];
  const t = say(lang);
  const total = guide.steps.length;
  return (
    <aside className="inspector" aria-label={t('Step settings', '단계 설정')}>
      <div className="panel-content">
        <div className="row inspector-head">
          <h2>{t('Step ' + (index + 1), index + 1 + '단계')}</h2>
          <div className="actions">
            <Icon
              label={t('Duplicate step', '단계 복제')}
              disabled={total >= MAX_STEPS}
              onClick={copy}
            >
              <Copy />
            </Icon>
            <Icon label={t('Delete step', '단계 삭제')} className="danger" onClick={remove}>
              <Trash2 />
            </Icon>
          </div>
        </div>
        <label className="field">
          {t('Title', '제목')}
          <input
            type="text"
            value={s.title}
            maxLength={MAX_TITLE}
            onChange={(e) => change({ title: e.target.value }, 'title')}
            placeholder={t('What should they do?', '무엇을 해야 하나요?')}
          />
        </label>
        <label className="field">
          {t('Description', '설명')}
          <textarea
            value={s.text}
            maxLength={MAX_TEXT}
            rows={4}
            placeholder={t('Add a short instruction…', '따라 할 방법을 적어 주세요…')}
            onChange={(e) => change({ text: e.target.value }, 'text')}
          />
          {s.text.length > 500 && (
            <small>
              {s.text.length}/{MAX_TEXT}
            </small>
          )}
        </label>
        <div className="group">
          <div className="row">
            <h3>{t('Hotspot', '클릭 위치')}</h3>
            {s.point ? (
              <button className="link" onClick={() => change({ point: null })}>
                <X size={13} />
                {t('Remove', '지우기')}
              </button>
            ) : (
              <button className="link" onClick={() => change({ point: { x: 0.5, y: 0.5 } })}>
                <Plus size={14} />
                {t('Add', '추가')}
              </button>
            )}
          </div>
          <Palette lang={lang} value={guide.accent} change={color} />
          <small>{t('Color applies to all steps.', '모든 단계에 같은 색이 적용돼요.')}</small>
        </div>
        {(s.covers.length > 0 || mode === 'cover') && (
          <div className="group redactions">
            <h3>
              <EyeOff size={16} /> {t('Redactions', '가린 영역')} ({s.covers.length})
            </h3>
            {!s.covers.length ? (
              <small>
                {t(
                  'Drag on the image to cover private information.',
                  '이미지 위를 드래그해 민감한 정보를 가리세요.',
                )}
              </small>
            ) : (
              <>
                <button
                  className="secondary wide"
                  onClick={() => change({ covers: s.covers.slice(0, -1) })}
                >
                  <RotateCcw />
                  {t('Remove last cover', '마지막 영역 지우기')}
                </button>
                <button className="secondary wide" disabled={total === 1} onClick={all}>
                  <Layers />
                  {t('Apply covers to all', '전체에 똑같이 가리기')}
                </button>
                <small>
                  {t(
                    'Check placement on screens with different layouts.',
                    '화면마다 위치가 맞는지 확인하세요.',
                  )}
                </small>
              </>
            )}
          </div>
        )}
        <div className="group row move">
          <h3>{t('Reorder', '순서 변경')}</h3>
          <div className="actions">
            <Icon
              label={t('Move earlier', '앞으로 이동')}
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
            >
              <ArrowUp />
            </Icon>
            <Icon
              label={t('Move later', '뒤로 이동')}
              disabled={index === total - 1}
              onClick={() => move(index, index + 1)}
            >
              <ArrowDown />
            </Icon>
          </div>
        </div>
        <div className="group replace">
          <button className="plain" onClick={replace}>
            <ImagePlus />
            {t('Replace image', '이미지 교체')}
          </button>
          <small>
            {s.image.w} × {s.image.h} px
          </small>
        </div>
      </div>
      <p className="privacy">
        <LockKeyhole />
        {t('Processed on your device', '내 기기에서만 처리')}
      </p>
    </aside>
  );
}
