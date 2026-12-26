import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
} from 'react';
import {
  ArrowDownToLine,
  Check,
  CircleHelp,
  FileArchive,
  FileCode2,
  FileImage,
  Info,
  LockKeyhole,
  X,
} from 'lucide-react';
import { colors, type Lang, type Guide, type Accent } from './core.ts';
import { portable } from './media.ts';
import { guideHtml } from './export/html.ts';
import { exportFile, type Format } from './export/files.ts';

export const say = (lang: Lang) => (en: string, ko: string) => (lang === 'ko' ? ko : en);
export const project = 'https://github.com/plumspace/plum-steps';
export function Icon({
  label,
  children,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button className={'icon ' + className} aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}
export function Dialog({
  title,
  lang,
  close,
  children,
  kind = '',
  busy = false,
}: {
  title: string;
  lang: Lang;
  close: () => void;
  children: ReactNode;
  kind?: string;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const label = useId();
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={label}
      className={kind}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (!busy && e.target === ref.current) {
          const r = ref.current!.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <div className="modal-head">
        <h2 id={label}>{title}</h2>
        <Icon label={say(lang)('Close', '닫기')} onClick={close} disabled={busy}>
          <X />
        </Icon>
      </div>
      {children}
    </dialog>
  );
}
export function Progress({ label, value }: { label: string; value: number }) {
  return (
    <div role="status" className="progress">
      <div className="row">
        <span>{label}</span>
        <span>{Math.round(value * 100)}%</span>
      </div>
      <progress aria-label={label} max={1} value={value} />
    </div>
  );
}

export function Palette({
  lang,
  value,
  change,
}: {
  lang: Lang;
  value: Accent;
  change: (c: Accent) => void;
}) {
  const names =
    lang === 'ko'
      ? ['주홍', '파랑', '청록', '장미', '보라', '검정', '황토']
      : ['Vermilion', 'Blue', 'Teal', 'Rose', 'Plum', 'Ink', 'Ochre'];
  return (
    <div className="palette">
      {colors.map((color, i) => (
        <Icon
          label={names[i]}
          key={color}
          onClick={() => change(color)}
          aria-pressed={value === color}
          style={{ color: color }}
        >
          <span>{value === color && <Check color="white" size={15} strokeWidth={3} />}</span>
        </Icon>
      ))}
    </div>
  );
}

type Common = { lang: Lang; close: () => void };
export function Preview({
  guide,
  lang,
  close,
  fail,
}: { guide: Guide; fail: (e: unknown) => void } & Common) {
  const [src, setSrc] = useState('');
  const preview = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    function requestClose(event: MessageEvent) {
      if (
        preview.current?.contentWindow &&
        event.source === preview.current.contentWindow &&
        event.data === 'plum-steps:close-preview'
      )
        close();
    }
    window.addEventListener('message', requestClose);
    return () => window.removeEventListener('message', requestClose);
  }, [close]);
  const t = say(lang);
  useEffect(() => {
    let active = true;
    portable(guide, lang)
      .then(guideHtml)
      .then((x) => {
        if (active) setSrc(x);
      })
      .catch((e) => {
        if (active) {
          fail(e);
          close();
        }
      });
    return () => {
      active = false;
    };
  }, [guide, lang]);
  return (
    <Dialog title={t('Preview', '미리 보기')} lang={lang} close={close} kind="preview-dialog">
      {src ? (
        <iframe
          ref={preview}
          sandbox="allow-scripts allow-modals"
          srcDoc={src}
          title={t('Guide preview', '가이드 미리 보기')}
        />
      ) : (
        <p role="status">{t('Preparing guide…', '가이드를 준비하고 있어요…')}</p>
      )}
    </Dialog>
  );
}

export function ExportDialog({
  guide,
  lang,
  close,
  saved,
}: { guide: Guide; saved: (format: Format) => void } & Common) {
  const t = say(lang);
  const [format, setFormat] = useState<Format>('html');
  const [delay, setDelay] = useState(2500);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const options = [
    [
      'html',
      FileCode2,
      t('Interactive HTML', '클릭형 HTML'),
      t(
        'Open offline, edit again or print as a PDF.',
        '오프라인에서 열고 다시 편집하거나 PDF로 인쇄할 수 있어요.',
      ),
    ],
    [
      'markdown',
      FileArchive,
      t('Markdown + images', 'Markdown + 이미지'),
      t(
        'Get a README and numbered PNGs in one ZIP.',
        'README와 번호가 표시된 PNG를 ZIP으로 묶어요.',
      ),
    ],
    [
      'gif',
      FileImage,
      t('Animated GIF', '움직이는 GIF'),
      t(
        'Loop the steps and markers. Long titles are shortened.',
        '화면과 번호를 반복 재생해요. 긴 제목은 짧게 표시돼요.',
      ),
    ],
  ] as const;
  async function run() {
    setProgress(0);
    setError('');
    try {
      await exportFile(guide, lang, format, delay, setProgress);
      saved(format);
    } catch (e) {
      setError(errorText(e, lang));
      setProgress(null);
    }
  }
  const busy = progress !== null;
  const extension = format === 'markdown' ? 'ZIP' : format.toUpperCase();
  return (
    <Dialog title={t('Export guide', '가이드 내보내기')} lang={lang} close={close} busy={busy}>
      <div className="modal-body">
        <div className="formats">
          {options.map(([key, Symbol, name, info]) => (
            <button
              key={key}
              className="format"
              disabled={busy}
              aria-pressed={key === format}
              onClick={() => {
                setFormat(key);
                setError('');
              }}
            >
              <Symbol size={24} />
              <span>
                <strong>{name}</strong>
                <small>{info}</small>
              </span>
              {key === format && <Check />}
            </button>
          ))}
        </div>
        {format === 'gif' && (
          <label className="row">
            {t('Time per step', '단계별 시간')}
            <select
              value={delay}
              disabled={busy}
              onChange={(e) => setDelay(Number(e.target.value))}
            >
              {[1000, 1500, 2000, 2500, 3000, 4000, 5000].map((d) => (
                <option value={d} key={d}>
                  {d / 1000}
                  {t('s', '초')}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="note">
          <LockKeyhole />
          {t(
            'Covers are permanent in exports. Check every screen and caption before sharing.',
            '내보낸 파일에서는 가린 부분을 복원할 수 없어요. 공유 전에 모든 화면과 설명을 확인하세요.',
          )}
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {busy ? (
          <Progress label={t('Preparing download', '파일 준비 중')} value={progress} />
        ) : (
          <button className="primary wide" onClick={run}>
            <ArrowDownToLine />
            {t('Download ' + extension, extension + ' 다운로드')}
          </button>
        )}
      </div>
    </Dialog>
  );
}
export function Help({ lang, close, load }: { load: () => void } & Common) {
  const t = say(lang);
  return (
    <Dialog title={t('Using Plum Steps', 'Plum Steps 사용법')} lang={lang} close={close}>
      <div className="modal-body help">
        <section>
          <h3>{t('Start with your screens', '화면 가져오기')}</h3>
          <p>
            {t(
              'Drop images or a short recording into the editor. You can also paste a screenshot. Use Add to append steps, or New guide to start over.',
              '녹화 파일이나 스크린샷을 끌어오세요. 이미지 붙여넣기도 됩니다. 편집 중에는 아래의 추가 버튼으로 장면을 더할 수 있어요.',
            )}
          </p>
        </section>
        <section>
          <h3>{t('Choose a click target', '클릭 위치 지정하기')}</h3>
          <p>
            {t(
              'Click a spot on each image. Use arrow keys while the image is focused for precision. Drag a cover over sensitive details.',
              '이미지를 클릭해 위치를 정하고 방향키로 조정하세요. 민감한 정보는 가리기 도구로 드래그하세요.',
            )}
          </p>
        </section>
        <section>
          <h3>{t('Keep your work', '작업 저장하기')}</h3>
          <p>
            {t(
              'Download interactive HTML before leaving. Reopen the file here to keep editing, or open it in a browser to play and print. Covers are flattened on export.',
              '나가기 전에 클릭형 HTML로 저장하세요. 편집기에 다시 넣으면 수정할 수 있고 브라우저에서 열면 재생과 인쇄가 가능해요. 가린 부분은 파일에서 복원할 수 없어요.',
            )}
          </p>
        </section>
        <p className="note">
          <Info />
          {t(
            'This tab holds your work in memory. No media uploads or autosave. Only the language setting is remembered.',
            '작업은 이 탭의 메모리에만 유지돼요. 업로드나 자동 저장은 하지 않고 언어 설정만 기억해요.',
          )}
        </p>
        <div className="row">
          <a
            target="_blank"
            rel="noreferrer"
            href={
              'https://plumspace.github.io/plum-steps/' +
              (lang === 'ko' ? 'guide-ko' : 'guide') +
              '.html'
            }
          >
            {t('View online tutorial', '온라인 사용법 보기')}
          </a>
          <a
            target="_blank"
            rel="noreferrer"
            href={project + '/releases/latest/download/plum-steps.html'}
          >
            {t('Offline editor', '오프라인 편집기')}
          </a>
        </div>
        <div className="row">
          <button className="secondary" onClick={load}>
            <CircleHelp />
            {t('Open example', '예제 열기')}
          </button>
          <a href={project} target="_blank" rel="noreferrer">
            GitHub · v{__VERSION__}
          </a>
        </div>
      </div>
    </Dialog>
  );
}
export function errorText(err: unknown, lang: Lang) {
  const t = say(lang);
  switch (err instanceof Error ? err.message : '') {
    case 'image':
      return t(
        'Could not read this image. Try PNG, JPEG or WebP up to 64 megapixels.',
        '이미지를 읽을 수 없어요. 6,400만 화소 이하 PNG, JPEG, WebP를 사용하세요.',
      );
    case 'largeImage':
      return t('Choose images under 32 MiB each.', '이미지당 32MiB 이하로 선택하세요.');
    case 'largeDoc':
      return t(
        'The guide is over 96 MiB. Split it into shorter guides.',
        '가이드가 96MiB를 넘어요. 여러 편으로 나눠 주세요.',
      );
    case 'document':
      return t(
        'Open an interactive HTML file exported from Plum Steps.',
        'Plum Steps에서 내보낸 클릭형 HTML을 선택하세요.',
      );
    case 'video':
      return t(
        'This browser could not read the video. Try a WebM or H.264 MP4 file.',
        '영상을 읽지 못했어요. WebM 또는 H.264 MP4로 다시 시도하세요.',
      );
    case 'duration':
      return t(
        'Use a recording up to 5 minutes and 512 MiB.',
        '5분, 512MiB 이하의 녹화를 선택하세요.',
      );
    case 'limit':
      return t(
        'A guide can hold up to 48 steps. Remove some steps first.',
        '가이드에는 최대 48단계까지 넣을 수 있어요. 일부를 먼저 삭제하세요.',
      );
    case 'media':
      return t(
        'Choose one video, one exported HTML guide, or multiple PNG, JPEG or WebP images.',
        '영상 한 개, 내보낸 HTML 한 개 또는 여러 장의 PNG, JPEG, WebP 이미지를 선택하세요.',
      );
    case 'capture':
      return t(
        'Recording was unavailable. Check screen-sharing permissions or open a recording instead.',
        '녹화할 수 없어요. 화면 공유 권한을 확인하거나 녹화 파일을 열어 주세요.',
      );
    default:
      return t(
        'Could not finish that operation. Try smaller files or fewer steps.',
        '작업을 마치지 못했어요. 파일 크기나 단계 수를 줄여 주세요.',
      );
  }
}
