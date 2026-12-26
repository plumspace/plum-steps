import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Plus,
  Play,
  Pause,
  FolderOpen,
  ArrowLeft,
  LockKeyhole,
} from 'lucide-react';
import type { Lang } from './core.ts';
import { plate, frame } from './sample.ts';
import { say, project, Icon } from './ui.tsx';
import logo from './assets/logo.svg';

export function Wordmark() {
  return (
    <span className="wordmark">
      <img width="30" height="24" src={logo} alt="" />
      Plum Steps
    </span>
  );
}
export const two = (n: number) => String(n).padStart(2, '0');
function Print({ index }: { index: number }) {
  const { x, y, w, h } = frame(index);
  return (
    <span className="print" aria-hidden="true">
      <img
        src={plate}
        alt=""
        draggable={false}
        style={{
          width: (1040 / w) * 100 + '%',
          left: (-x / w) * 100 + '%',
          top: (-y / h) * 100 + '%',
        }}
      />
    </span>
  );
}
function Reel({ lang, load }: { lang: Lang; load: () => void }) {
  const [current, select] = useState(6);
  const [play, setPlay] = useState(false);
  const t = say(lang);
  const count = 11;
  useEffect(() => {
    if (!play) return;
    const timer = window.setInterval(() => select((i) => (i + 1) % count), 145);
    const hide = () => {
      if (document.hidden) setPlay(false);
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [play]);
  const change = (index: number) => {
    setPlay(false);
    select(index);
  };
  const toggle = () => setPlay((v) => !v);
  const label = play ? t('Pause sequence', '재생 멈추기') : t('Play sequence', '연속사진 재생');
  return (
    <figure className="reel" aria-label={t('The Horse in Motion, 1878', '달리는 말, 1878년')}>
      <div className="plate-frame">
        <button className="hero-print" onClick={toggle} aria-label={label}>
          <Print index={current} />
        </button>
      </div>
      <div className="frame-track">
        <Icon label={label} onClick={toggle} className="play-frames">
          {play ? <Pause fill="currentColor" size={16} /> : <Play fill="currentColor" size={16} />}
        </Icon>
        <div
          className="frames"
          onPointerMove={(e) => {
            if (e.buttons !== 1 || !e.isPrimary) return;
            const r = e.currentTarget.getBoundingClientRect();
            change(
              Math.min(
                count - 1,
                Math.max(0, Math.floor(((e.clientX - r.left) * count) / r.width)),
              ),
            );
          }}
          onKeyDown={(e) => {
            if (!['ArrowLeft', 'ArrowRight', 'End', 'Home'].includes(e.key)) return;
            e.preventDefault();
            const i =
              e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? count - 1
                  : (current + (e.key === 'ArrowLeft' ? -1 : 1) + count) % count;
            change(i);
            e.currentTarget.querySelectorAll('button')[i].focus();
          }}
        >
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              aria-pressed={current === i}
              tabIndex={current === i ? 0 : -1}
              aria-label={t('Frame ' + (i + 1), i + 1 + '번 사진')}
              onPointerDown={(e) => {
                if (e.isPrimary && e.button === 0) change(i);
              }}
              onClick={(e) => {
                if (e.detail === 0) change(i);
              }}
            >
              <Print index={i} />
            </button>
          ))}
        </div>
        <span className="counter">
          {two(current + 1)}
          <i>/</i>
          {two(count)}
        </span>
      </div>
      <figcaption>
        <span>
          <em>The Horse in Motion</em>
          <span className="separator">·</span>1878
        </span>
        <button className="try-sample" onClick={load}>
          {t('Edit example', '예제 편집하기')}
          <ArrowRight size={16} />
        </button>
      </figcaption>
    </figure>
  );
}

interface StartProps {
  lang: Lang;
  language: () => void;
  help: () => void;
  load: () => void;
  choose: () => void;
  children: ReactNode;
  resume?: () => void;
  undo?: () => void;
  redo?: () => void;
}
export function Start({
  lang,
  language,
  help,
  load,
  choose,
  children,
  resume,
  undo,
  redo,
}: StartProps) {
  const t = say(lang);
  return (
    <div className="start">
      <header className="mast">
        <Wordmark />
        <nav aria-label={t('About', '정보')}>
          <button onClick={help}>{t('Help', '사용법')}</button>
          <button className="lang" onClick={language}>
            {t('한국어', 'English')}
          </button>
          <a href={project} target="_blank" rel="noreferrer">
            GitHub <ArrowUpRight size={15} />
          </a>
        </nav>
      </header>
      <main className="start-main">
        <section className="intro">
          <h1>
            {t('Turn recordings', '화면 녹화를')}
            <br />
            {t('into guides', '단계별 가이드로')}
            <span>.</span>
          </h1>
          <p>
            {t('Drop a video or screenshots here.', '동영상이나 스크린샷을 여기에 놓으세요.')}
            <br />
            {t(
              'Share a clickable guide in one HTML file.',
              '완성한 가이드는 HTML 파일 하나로 공유하세요.',
            )}
          </p>
          <div className="start-actions">
            <button className="primary choose" onClick={choose}>
              <Plus />
              {t('Open files', '파일 열기')}
            </button>
            {children}
          </div>
          <div className="resume">
            {resume ? (
              <button onClick={resume}>
                <ArrowLeft />
                {t('Return to editor', '편집하던 가이드로 돌아가기')}
              </button>
            ) : (
              <button className="reopen" onClick={choose}>
                <FolderOpen />
                {t('Reopen an exported guide', '저장한 가이드 다시 열기')}
              </button>
            )}
            {undo && <button onClick={undo}>{t('Undo', '실행 취소')}</button>}
            {redo && <button onClick={redo}>{t('Redo', '다시 실행')}</button>}
          </div>
        </section>
        <Reel lang={lang} load={load} />
      </main>
      <footer className="start-foot">
        <span>
          <LockKeyhole size={14} />
          {t('Files stay in this browser.', '파일은 이 브라우저 안에서만 처리됩니다.')}
        </span>
        <a href="https://www.loc.gov/item/97502309/" target="_blank" rel="noreferrer">
          Eadweard Muybridge · Library of Congress <ArrowUpRight size={13} />
        </a>
      </footer>
    </div>
  );
}
