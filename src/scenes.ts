import { MAX_STEPS } from './core.ts';

export type Frame = { time: number; data: Uint8ClampedArray };
export type Density = 'more' | 'normal' | 'less';
const sensitivity = { more: 0.003, normal: 0.012, less: 0.055 };

// Count pixels with at least one meaningful channel change. Small codec noise
// and a moving pointer should not split an otherwise steady screen.
export function distance(a: Frame, b: Frame) {
  const x = a.data,
    y = b.data;
  if (x.length !== y.length || !x.length) throw new Error('frame');
  let count = 0;
  for (let i = 0; i < x.length; i += 4) {
    if (
      Math.abs(x[i] - y[i]) > 32 ||
      Math.abs(x[i + 1] - y[i + 1]) > 32 ||
      Math.abs(x[i + 2] - y[i + 2]) > 32
    )
      count++;
  }
  return (count * 4) / x.length;
}

// Keep a representative of each pause. Compare against the last accepted
// screen as well as adjacent samples, so gradual changes are not lost.
export function scenes(frames: Frame[], density: Density = 'normal', limit = MAX_STEPS): number[] {
  if (!frames.length || limit < 1) return [];
  const cutoff = sensitivity[density];
  const stable = Math.min(cutoff * 0.7, 0.009);
  const accepted: Frame[] = [];
  function offer(i: number) {
    const last = accepted.at(-1);
    if (!last || distance(last, frames[i]) >= cutoff) accepted.push(frames[i]);
  }
  let start = 0;
  for (let i = 1; i <= frames.length; i++) {
    if (i < frames.length && distance(frames[i - 1], frames[i]) < stable) continue;
    if (i - start >= 2 || start === 0 || i === frames.length)
      offer(Math.floor((start + i - 1) / 2));
    start = i;
  }
  if (accepted.length <= limit) return accepted.map((f) => f.time);
  if (limit === 1) return [accepted[0].time];
  return Array.from(
    { length: limit },
    (_, i) => accepted[Math.round((i * (accepted.length - 1)) / (limit - 1))].time,
  );
}
export function sampleTimes(duration: number) {
  const count = Math.min(660, Math.max(1, Math.ceil(duration * 3)));
  return Array.from({ length: count }, (_, i) => (duration * (i + 0.5)) / count);
}
