import { useEffect, useRef, useState } from 'react';
import { Check, FileInput, Film, ImagePlus, MonitorPlay, Plus, Square } from 'lucide-react';
import { MAX_VIDEO_BYTES, shortTime, type Lang, type Step } from './core.ts';
import { ready, scan, seek, snapshot, extract } from './media.ts';
import { scenes, type Frame, type Density } from './scenes.ts';
import { Dialog, Progress, errorText, say } from './ui.tsx';

type Props = { lang: Lang; close: () => void };
export function ImportDialog({
  lang,
  close,
  choose,
  recorded,
  add,
  capture,
  direct = false,
}: {
  direct?: boolean;
  capture: (v: boolean) => void;
  choose: () => void;
  recorded: (video: File) => void;
  add: boolean;
} & Props) {
  const t = say(lang);
  const [status, setStatus] = useState<'ready' | 'request' | 'recording' | 'ending'>('ready');
  const [seconds, setSeconds] = useState(0);
  const [err, setErr] = useState('');
  const controller = useRef<AbortController | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const canRecord =
    !!navigator.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== 'undefined';
  useEffect(
    () => () => {
      controller.current?.abort();
      capture(false);
    },
    [],
  );
  function cancel() {
    controller.current?.abort();
    setStatus('ready');
    setSeconds(0);
    setErr('');
    capture(false);
    close();
  }
  async function start() {
    const abort = new AbortController();
    controller.current = abort;
    capture(true);
    setStatus('request');
    setErr('');
    let stream: MediaStream | undefined;
    let timer = 0;
    const stopTracks = () => {
      window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    const fail = () => {
      stopTracks();
      if (!abort.signal.aborted) {
        setErr(errorText(new Error('capture'), lang));
        capture(false);
        setStatus('ready');
        abort.abort();
      }
    };
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 15, max: 30 } },
        audio: false,
      });
      if (abort.signal.aborted) {
        stopTracks();
        return;
      }
      const media = new MediaRecorder(stream, { videoBitsPerSecond: 3_000_000 });
      recorder.current = media;
      const chunks: Blob[] = [];
      let bytes = 0;
      const stop = () => {
        if (media.state !== 'inactive') media.stop();
        stopTracks();
      };
      const began = performance.now();
      media.ondataavailable = (e) => {
        bytes += e.data.size;
        if (e.data.size) chunks.push(e.data);
        if (bytes > MAX_VIDEO_BYTES - 4000000) stop();
      };
      media.onerror = fail;
      media.onstop = () => {
        stopTracks();
        if (abort.signal.aborted) return;
        if (!bytes || bytes > MAX_VIDEO_BYTES) {
          fail();
          return;
        }
        const type = media.mimeType.split(';')[0] || chunks[0].type.split(';')[0];
        recorded(
          new File(chunks, ['capture', type === 'video/mp4' ? 'mp4' : 'webm'].join('.'), { type }),
        );
      };
      stream.getVideoTracks()[0].addEventListener('ended', stop, { once: true });
      abort.signal.addEventListener('abort', stop, { once: true });
      media.start(1000);
      setStatus('recording');
      setSeconds(0);
      timer = window.setInterval(() => {
        const elapsed = (performance.now() - began) / 1000;
        setSeconds(elapsed);
        if (elapsed >= 298) stop();
      }, 250);
    } catch {
      fail();
    }
  }
  const active = status !== 'ready';
  if (direct && !active && !err)
    return canRecord ? (
      <button className="record-start" onClick={start}>
        <span />
        {t('Record screen', '화면 녹화')}
      </button>
    ) : null;
  return (
    <Dialog
      title={
        active
          ? t('Screen recording', '화면 녹화')
          : add
            ? t('Add steps', '단계 추가')
            : t('New guide', '새 가이드')
      }
      lang={lang}
      close={cancel}
    >
      <div className="modal-body">
        {active ? (
          <div className="recording">
            <div className="rec-clock">
              {status === 'request'
                ? t('Choose a screen…', '녹화할 화면을 선택하세요…')
                : shortTime(seconds)}
            </div>
            <p>
              {t(
                'Video only. Recording stops automatically before 5 minutes.',
                '소리 없이 화면만 녹화해요. 5분 전에 자동으로 멈춥니다.',
              )}
            </p>
            <div className="actions">
              <button className="secondary" onClick={cancel}>
                {t('Discard', '버리기')}
              </button>
              <button
                className="primary"
                disabled={status !== 'recording'}
                onClick={() => {
                  setStatus('ending');
                  recorder.current?.stop();
                }}
              >
                <Square size={14} fill="currentColor" />
                {t('Stop and review', '중지 후 확인')}
              </button>
            </div>
          </div>
        ) : (
          <>
            <button className="picker" onClick={choose}>
              <span>
                <ImagePlus />
                <Film />
              </span>
              <strong>
                {t('Choose screenshots or a recording', '스크린샷 또는 녹화 파일 선택')}
              </strong>
              <small>
                {t(
                  'PNG, JPEG, WebP or a video up to 5 min · 512 MiB',
                  'PNG, JPEG, WebP 또는 5분 · 512MiB 이하 영상',
                )}
              </small>
              <small>
                {t(
                  'Drop files here or paste an image',
                  '여기에 파일을 놓거나 이미지를 붙여넣으세요',
                )}
              </small>
            </button>
            {canRecord && (
              <button className="secondary wide" onClick={start}>
                <MonitorPlay />
                {t('Record screen without audio', '소리 없이 화면 녹화')}
              </button>
            )}
            <button className="plain wide" onClick={choose}>
              <FileInput />
              {t('Reopen exported HTML', '내보낸 HTML 다시 열기')}
            </button>
            <p className="muted">
              {t(
                'Your media stays on this device. Images are resized to 1,920 px on the longest side.',
                '미디어는 이 기기에서만 처리해요. 이미지는 긴 쪽을 최대 1,920px로 맞춰요.',
              )}
            </p>
            {err && (
              <p role="alert" className="error">
                {err}
              </p>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}

type Thumb = { time: number; src: string; selected: boolean };
export function VideoDialog({
  lang,
  close,
  file,
  done,
  capacity,
}: Props & { file: File; done: (steps: Step[]) => void; capacity: number }) {
  const t = say(lang);
  const video = useRef<HTMLVideoElement>(null);
  const ctrl = useRef<AbortController | null>(null);
  const samples = useRef<Frame[]>([]);
  const [thumbs, setThumbs] = useState<Thumb[]>([]);
  const [mode, setMode] = useState<Density>('normal');
  const [err, setErr] = useState('');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState<'scan' | 'extract' | 'select' | null>('scan');
  const [time, setTime] = useState(0);
  const count = thumbs.filter((x) => x.selected).length;
  const fail = (e: unknown) => {
    if (!(e instanceof DOMException && e.name === 'AbortError')) setErr(errorText(e, lang));
  };
  async function choose(density: Density, signal: AbortSignal) {
    const el = video.current!;
    el.pause();
    setMode(density);
    setBusy('select');
    setProgress(0);
    const times = scenes(samples.current, density, capacity);
    const items: Thumb[] = [];
    for (const time of times) {
      await seek(el, time, signal);
      items.push({ time, src: snapshot(el, 280).src, selected: true });
      setProgress(items.length / times.length);
    }
    await seek(el, times[0] ?? 0, signal);
    setThumbs(items);
    setBusy(null);
  }
  useEffect(() => {
    const el = video.current!;
    const abort = new AbortController();
    ctrl.current = abort;
    const url = URL.createObjectURL(file);
    async function process() {
      await ready(el, url, abort.signal);
      samples.current = await scan(el, abort.signal, setProgress);
      await choose('normal', abort.signal);
    }
    process().catch(fail);
    return () => {
      abort.abort();
      el.pause();
      el.removeAttribute('src');
      el.load();
      URL.revokeObjectURL(url);
    };
  }, [file]);
  async function finish() {
    const el = video.current!;
    el.pause();
    setBusy('extract');
    setProgress(0);
    try {
      const steps = await extract(
        el,
        thumbs.filter((x) => x.selected).map((x) => x.time),
        ctrl.current!.signal,
        setProgress,
      );
      done(steps);
    } catch (e) {
      fail(e);
    }
  }
  function add() {
    const el = video.current!;
    el.pause();
    if (el.seeking || el.readyState < 2) return;
    const point = el.currentTime;
    const item = { time: point, src: snapshot(el, 280).src, selected: true };
    setThumbs((list) =>
      [...list.filter((x) => Math.abs(x.time - point) > 0.04), item].sort(
        (a, b) => a.time - b.time,
      ),
    );
  }
  return (
    <Dialog
      title={t('Choose your steps', '단계 선택')}
      lang={lang}
      close={close}
      kind="video-dialog"
    >
      <div className="modal-body">
        <video
          ref={video}
          hidden={!!busy || !!err}
          muted
          playsInline
          controls={!busy}
          disablePictureInPicture
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        />
        {err ? (
          <>
            <p role="alert" className="error">
              {err}
            </p>
            <button className="secondary" onClick={close}>
              {t('Close', '닫기')}
            </button>
          </>
        ) : busy ? (
          <>
            <Progress
              value={progress}
              label={
                busy === 'scan'
                  ? t('Finding pauses in your recording', '영상에서 멈춘 장면 찾는 중')
                  : busy === 'extract'
                    ? t('Preparing steps', '단계 준비 중')
                    : t('Collecting frames', '장면 모으는 중')
              }
            />
            <button className="secondary" onClick={close}>
              {t('Cancel', '취소')}
            </button>
          </>
        ) : (
          <>
            <div className="row video-tools">
              <label>
                {t('Detect', '감지')}{' '}
                <select
                  value={mode}
                  onChange={(e) => {
                    if (
                      window.confirm(
                        t(
                          'Detect again? This resets your frame selection.',
                          '장면을 다시 찾을까요? 선택한 장면이 초기화됩니다.',
                        ),
                      )
                    )
                      choose(e.target.value as Density, ctrl.current!.signal).catch(fail);
                  }}
                >
                  <option value="more">{t('More steps', '더 많이')}</option>
                  <option value="normal">{t('Balanced', '보통')}</option>
                  <option value="less">{t('Fewer steps', '더 적게')}</option>
                </select>
              </label>
              <button
                className="secondary"
                onClick={add}
                disabled={
                  count >= capacity ||
                  thumbs.some((x) => x.selected && Math.abs(x.time - time) < 0.04)
                }
              >
                <Plus />
                {t('Add frame', '장면 추가')} {shortTime(time)}
              </button>
            </div>
            <small>
              {t(
                'Toggle frames below, or pause the video to add a missing step.',
                '아래 장면을 눌러 선택하거나, 영상을 멈추고 빠진 장면을 추가하세요.',
              )}
            </small>
            <div className="film">
              {thumbs.map((item) => (
                <button
                  key={item.time}
                  aria-pressed={item.selected}
                  disabled={!item.selected && count >= capacity}
                  onClick={() => {
                    const el = video.current!;
                    el.pause();
                    el.currentTime = item.time;
                    setThumbs(
                      thumbs.map((x) => (x === item ? { ...x, selected: !x.selected } : x)),
                    );
                  }}
                >
                  <img src={item.src} alt="" />
                  <span>
                    {shortTime(item.time)}
                    {item.selected && <Check size={14} />}
                  </span>
                </button>
              ))}
            </div>
            <div className="row">
              <span>
                {count} / {capacity}
              </span>
              <button className="primary" onClick={finish} disabled={!count}>
                {t('Use ' + count + ' step' + (count === 1 ? '' : 's'), count + '개 단계 사용')}
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
