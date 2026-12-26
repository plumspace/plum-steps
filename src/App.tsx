import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowDownToLine,
  FilePlus2,
  ImagePlus,
  Pencil,
  CircleHelp,
  Languages,
  ArrowLeft,
  Play,
  Redo2,
  Undo2,
  X,
} from 'lucide-react';
import {
  blankGuide,
  displayTitle,
  makeStep,
  MAX_STEPS,
  MAX_TITLE,
  MAX_VIDEO_BYTES,
  newId,
  reorder,
  type Lang,
  type Step,
} from './core.ts';
import { loadImage, openGuide } from './media.ts';
import { example } from './sample.ts';
import { useHistory } from './history.ts';
import { Stage, type Mode } from './Stage.tsx';
import { Rail, Inspector } from './editor.tsx';
import { Dialog, Progress, Icon, say, Help, Preview, ExportDialog, errorText } from './ui.tsx';
import { ImportDialog, VideoDialog } from './video.tsx';
import { Start, Wordmark } from './Start.tsx';

type Modal = 'import' | 'new' | 'help' | 'export' | 'preview' | 'video' | null;
function language(): Lang {
  try {
    const value = localStorage.getItem('plum-language');
    if (value === 'ko' || value === 'en') return value;
  } catch {
    /* Storage can be unavailable in private browsing. */
  }
  return navigator.language.startsWith('ko') ? 'ko' : 'en';
}

export default function App() {
  const [lang, setLang] = useState<Lang>(language);
  const t = say(lang);
  const history = useHistory(blankGuide());
  const { guide, index, sample, dirty, select, replace, edit } = history;
  const steps = guide.steps;
  const step = steps[index];
  const [mode, setMode] = useState<Mode>('point');
  const [expanded, setExpanded] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const [loading, setLoading] = useState<number | null>(null);
  const [front, setFront] = useState(true);
  const home = front || !step;
  const [drag, setDrag] = useState(false);
  const [notice, setNotice] = useState<{ text: string; bad: boolean } | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  const [fresh, setFresh] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const replacement = useRef<HTMLInputElement>(null);
  const camera = useRef(false);

  const removable = sample || !steps.length;
  function close() {
    setModal(null);
    setVideo(null);
    camera.current = false;
  }
  function alert(text: string, bad = false) {
    setNotice({ text, bad });
  }
  function fail(e: unknown) {
    alert(errorText(e, lang), true);
  }
  function discard() {
    return (
      !dirty ||
      window.confirm(
        t(
          'Replace your current guide? Download the HTML first if you need to keep your edits.',
          '지금 가이드를 바꿀까요? 편집 내용을 남기려면 먼저 HTML을 다운로드하세요.',
        ),
      )
    );
  }
  function open(add: boolean) {
    setFresh(!add);
    setModal(add ? 'import' : 'new');
  }
  function choose() {
    const el = picker.current!;
    el.value = '';
    el.click();
  }
  function apply(stepsIn: Step[], reset: boolean) {
    setFront(false);
    setExpanded(false);
    if (reset) replace({ ...blankGuide(), steps: stepsIn }, false, false);
    else edit({ ...guide, steps: [...steps, ...stepsIn] }, steps.length);
    setMode('point');
    close();
  }
  async function importFiles(
    files: File[],
    reset = modal === 'new' || home || (modal !== 'import' && removable),
  ) {
    if (!files.length || loading !== null || camera.current) return;
    const file = files[0];
    const doc = files.length === 1 && (/\.html?$/i.test(file.name) || file.type === 'text/html');
    const capacity = MAX_STEPS - (reset ? 0 : steps.length);
    setNotice(null);
    close();
    try {
      if (doc) {
        setLoading(0);
        const opened = await openGuide(file);
        if (discard()) {
          replace(opened);
          setFront(false);
          setExpanded(false);
          setMode('point');
        }
        return;
      }
      if (files.length > capacity) throw new Error('limit');
      if (
        files.length === 1 &&
        (file.type.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(file.name))
      ) {
        if (file.size > MAX_VIDEO_BYTES) throw new Error('duration');
        setFresh(reset);
        setVideo(file);
        setModal('video');
        return;
      }

      setLoading(0);
      const incoming: Step[] = [];
      for (const file of files) {
        incoming.push(makeStep(await loadImage(file)));
        setLoading(incoming.length / files.length);
      }
      if (reset && !discard()) return;
      apply(incoming, reset);
    } catch (e) {
      fail(e);
    } finally {
      setLoading(null);
    }
  }
  async function loadExample(l: Lang, stayHome = false) {
    close();
    if (!discard()) return;
    setLoading(0);
    try {
      const next = await example(l);
      replace(next, true);
      setFront(stayHome);
      setExpanded(false);
      setMode('point');
    } catch (e) {
      alert(errorText(e, l), true);
    } finally {
      setLoading(null);
    }
  }
  function switchLanguage() {
    const language = lang === 'en' ? 'ko' : 'en';
    setLang(language);
    try {
      localStorage.setItem('plum-language', language);
    } catch {
      /* optional */
    }
    if (sample) void loadExample(language, home);
  }
  async function replaceImage(file: File | undefined) {
    if (!file || !step) return;
    setLoading(0);
    try {
      const image = await loadImage(file);
      change({ image });
      alert(
        t(
          'Image replaced. Check the hotspot and any covers.',
          '이미지를 바꿨어요. 클릭 위치와 가린 영역을 확인하세요.',
        ),
      );
    } catch (e) {
      fail(e);
    } finally {
      setLoading(null);
    }
  }
  function change(patch: Partial<Step>, key?: string) {
    edit(
      { ...guide, steps: steps.map((s, i) => (i === index ? { ...s, ...patch } : s)) },
      index,
      key ? step.id + key : undefined,
    );
  }
  function move(from: number, to: number) {
    if (from === to) return;
    edit({ ...guide, steps: reorder(steps, from, to) }, to);
  }
  function duplicate() {
    if (!step || steps.length >= MAX_STEPS) return;
    const next = steps.slice();
    next.splice(index + 1, 0, { ...step, id: newId() });
    edit({ ...guide, steps: next }, index + 1);
  }
  function remove() {
    if (!step) return;
    edit({ ...guide, steps: steps.filter((_, i) => i !== index) });
    alert(t('Step removed. Undo to restore it.', '삭제했어요. 실행 취소로 복원할 수 있어요.'));
  }
  function all() {
    const next = steps.map((s) => {
      if (s === step) return s;
      const other = step.covers.filter(
        (r) => !s.covers.some((c) => c.x === r.x && c.y === r.y && c.w === r.w && c.h === r.h),
      );
      return { ...s, covers: [...s.covers, ...other] };
    });
    edit({ ...guide, steps: next });
    alert(
      t(
        'Applied. Check every screen before sharing.',
        '적용했어요. 공유하기 전에 모든 화면을 확인하세요.',
      ),
    );
  }
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      home || sample
        ? t(
            'Plum Steps — Screen recordings to interactive guides',
            'Plum Steps — 녹화를 클릭형 가이드로',
          )
        : step
          ? displayTitle(guide.title, lang) + ' · Plum Steps'
          : 'Plum Steps';
  }, [lang, guide.title, home, sample]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), notice.bad ? 9000 : 3800);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    const importing =
      (!modal || modal === 'import' || modal === 'new') && loading === null && !camera.current;
    function drop(e: DragEvent) {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      setDrag(false);
      if (importing && !camera.current) void importFiles(Array.from(e.dataTransfer.files));
    }
    function over(e: DragEvent) {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      if (importing && !modal) setDrag(true);
    }
    function leave(e: DragEvent) {
      if (!e.relatedTarget) setDrag(false);
    }
    function paste(e: ClipboardEvent) {
      if (!importing || !e.clipboardData?.files.length) return;
      e.preventDefault();
      void importFiles(Array.from(e.clipboardData.files));
    }
    function key(e: KeyboardEvent) {
      if (modal || loading !== null || camera.current) return;
      if (home && step) {
        if (e.key === 'Escape') setFront(false);
        if (e.key === '?') setModal('help');
        return;
      }
      if (e.key === 'Escape') {
        setExpanded(false);
        setDrag(false);
      }
      const cmd = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (cmd && k === 's' && step) {
        e.preventDefault();
        setModal('export');
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      if (cmd && (k === 'z' || k === 'y')) {
        e.preventDefault();
        if (e.shiftKey || k === 'y') history.redo();
        else history.undo();
        return;
      }
      if (cmd || e.altKey || e.defaultPrevented) return;
      if (e.key === 'ArrowRight') select(index + 1);
      if (e.key === 'ArrowLeft') select(index - 1);
      if (e.key === '?' && !expanded) setModal('help');
    }
    window.addEventListener('drop', drop);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('paste', paste);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('drop', drop);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('paste', paste);
      window.removeEventListener('keydown', key);
    };
  });
  const add = () => open(true);
  const toEditor = () => {
    setFront(false);
  };
  const guideName = displayTitle(guide.title, lang);
  return (
    <div className="app" style={{ '--ink': guide.accent } as CSSProperties}>
      <input
        type="file"
        hidden
        ref={replacement}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          void replaceImage(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        type="file"
        hidden
        multiple
        data-import=""
        accept="image/png,image/jpeg,image/webp,video/*,.html,.htm"
        ref={picker}
        onChange={(e) => void importFiles(Array.from(e.target.files || []))}
      />

      {home ? (
        <Start
          lang={lang}
          language={switchLanguage}
          help={() => setModal('help')}
          load={() => loadExample(lang)}
          choose={choose}
          resume={step ? toEditor : undefined}
          undo={!step && history.canUndo ? history.undo : undefined}
          redo={!step && history.canRedo ? history.redo : undefined}
        >
          {modal === null && loading === null && (
            <ImportDialog
              direct
              lang={lang}
              close={close}
              choose={choose}
              add={false}
              capture={(v) => {
                camera.current = v;
              }}
              recorded={(file) => {
                setFresh(true);
                setVideo(file);
                setModal('video');
              }}
            />
          )}
        </Start>
      ) : (
        <>
          <header className="bar">
            <h1>
              <button
                onClick={() => {
                  setFront(true);
                  setExpanded(false);
                }}
                aria-label={t('Plum Steps start page', 'Plum Steps 시작 화면')}
                title={t('Start page', '시작 화면')}
              >
                <Wordmark />
                <ArrowLeft className="mobile-back" />
              </button>
            </h1>
            <div className="project">
              <label className="doc-title">
                <span aria-hidden="true">{guideName}</span>
                <input
                  aria-label={t('Guide title', '가이드 제목')}
                  maxLength={MAX_TITLE}
                  value={guide.title}
                  placeholder={guideName}
                  onChange={(e) => edit({ ...guide, title: e.target.value }, index, 'guide')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
                  }}
                />
                <Pencil size={14} />
              </label>
              {sample && <span className="sample">{t('Example', '예제')}</span>}
            </div>

            <div className="history actions">
              <Icon
                label={t('Undo', '실행 취소')}
                disabled={!history.canUndo}
                onClick={history.undo}
              >
                <Undo2 />
              </Icon>
              <Icon
                label={t('Redo', '다시 실행')}
                disabled={!history.canRedo}
                onClick={history.redo}
              >
                <Redo2 />
              </Icon>
            </div>

            <div className="main-actions actions">
              <Icon label={t('New guide', '새 가이드')} className="new" onClick={() => open(false)}>
                <FilePlus2 />
              </Icon>
              <button
                className="secondary"
                onClick={() => setModal('preview')}
                aria-label={t('Preview', '미리 보기')}
              >
                <Play size={15} />
                <span>{t('Preview', '미리 보기')}</span>
              </button>
              <button className="primary" onClick={() => setModal('export')}>
                {t('Export', '내보내기')}
                <ArrowDownToLine />
              </button>
            </div>
          </header>
          <main className="studio">
            <Stage
              step={step}
              lang={lang}
              index={index}
              mode={mode}
              expanded={expanded}
              expand={() => setExpanded(!expanded)}
              changeMode={setMode}
              change={change}
            />
            <Inspector
              lang={lang}
              guide={guide}
              index={index}
              mode={mode}
              change={change}
              select={select}
              color={(accent) => edit({ ...guide, accent })}
              copy={duplicate}
              remove={remove}
              replace={() => replacement.current?.click()}
              move={move}
              all={all}
            />
            <Rail guide={guide} lang={lang} index={index} select={select} add={add} move={move} />
          </main>
          <footer className="edit-foot">
            <button className="lang" onClick={switchLanguage}>
              <Languages size={15} />
              {t('한국어', 'English')}
            </button>
            <span>
              {dirty
                ? t('Download HTML to save your edits', 'HTML을 내려받으면 편집 내용이 저장돼요.')
                : sample
                  ? t('Editing the example', '예제 편집 중')
                  : t('Working locally', '이 기기에서 작업 중')}
            </span>
            <button onClick={() => setModal('help')}>
              <CircleHelp size={15} />
              {t('Help', '사용법')}
            </button>
          </footer>
        </>
      )}
      {drag && (
        <div className="drop-shade">
          <ImagePlus size={38} />
          {t('Drop files here', '여기에 파일을 놓으세요')}
        </div>
      )}
      {notice && (
        <div className="toast" role={notice.bad ? 'alert' : 'status'}>
          {notice.text}
          <Icon label={t('Dismiss', '알림 닫기')} onClick={() => setNotice(null)}>
            <X size={16} />
          </Icon>
        </div>
      )}
      {loading !== null && (
        <Dialog title={t('Preparing guide', '가이드 준비 중')} lang={lang} close={() => {}} busy>
          <div className="modal-body">
            <Progress label={t('Reading images', '이미지 읽는 중')} value={loading} />
          </div>
        </Dialog>
      )}
      {(modal === 'new' || modal === 'import') && (
        <ImportDialog
          lang={lang}
          close={close}
          choose={choose}
          add={!fresh}
          capture={(v) => {
            camera.current = v;
          }}
          recorded={(file) => {
            setVideo(file);
            setModal('video');
          }}
        />
      )}
      {modal === 'video' && video && (
        <VideoDialog
          file={video}
          lang={lang}
          close={close}
          capacity={fresh ? MAX_STEPS : MAX_STEPS - steps.length}
          done={(items) => {
            if (!fresh || discard()) apply(items, fresh);
            else close();
          }}
        />
      )}
      {modal === 'help' && <Help lang={lang} close={close} load={() => loadExample(lang)} />}
      {modal === 'export' && (
        <ExportDialog
          lang={lang}
          guide={guide}
          close={close}
          saved={(format) => {
            if (format === 'html') history.save();
            close();
            alert(t('Download started.', '다운로드를 시작했어요.'));
          }}
        />
      )}
      {modal === 'preview' && <Preview lang={lang} guide={guide} close={close} fail={fail} />}
    </div>
  );
}
