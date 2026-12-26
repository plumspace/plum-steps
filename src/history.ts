import { useRef, useState } from 'react';
import { clamp, type Guide } from './core.ts';

export type Snapshot = { guide: Guide; index: number; sample: boolean };
export function useHistory(first: Guide) {
  const [current, setCurrent] = useState<Snapshot>({ guide: first, index: 0, sample: false });
  const previous = useRef<Snapshot[]>([]);
  const following = useRef<Snapshot[]>([]);
  const [saved, setSaved] = useState(first);
  const lastGroup = useRef({ at: 0, key: '' });
  function replace(guide: Guide, sample = false, clean = true) {
    previous.current = [];
    following.current = [];
    lastGroup.current.key = '';
    if (clean) setSaved(guide);
    setCurrent({ guide, index: 0, sample });
  }
  function edit(guide: Guide, index = current.index, key = '') {
    const last = lastGroup.current;
    const now = performance.now();
    if (!key || key !== last.key || now - last.at > 900 || current.guide === saved) {
      previous.current.push(current);
      if (previous.current.length > 60) previous.current.shift();
    }
    lastGroup.current = { at: now, key };
    following.current = [];
    setCurrent({
      guide,
      index: clamp(index, 0, Math.max(0, guide.steps.length - 1)),
      sample: false,
    });
  }
  function select(index: number) {
    lastGroup.current.key = '';
    setCurrent((s) => ({ ...s, index: clamp(index, 0, Math.max(0, s.guide.steps.length - 1)) }));
  }
  function pop(from: Snapshot[], to: Snapshot[]) {
    const target = from.pop();
    if (target) {
      lastGroup.current.key = '';
      to.push(current);
      setCurrent(target);
    }
  }
  return {
    ...current,
    replace,
    edit,
    select,
    dirty: current.guide !== saved,
    save: () => setSaved(current.guide),
    undo: () => pop(previous.current, following.current),
    redo: () => pop(following.current, previous.current),
    canUndo: previous.current.length > 0,
    canRedo: following.current.length > 0,
  };
}
