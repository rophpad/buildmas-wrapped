"use client";

import { useCallback, useRef, useState } from "react";

const LIMIT = 60;

/**
 * Undo/redo over immutable snapshots. Changes sharing a coalesce key within
 * a short window (typing in a text box) count as one step.
 */
export function useHistory<T>(initial: T) {
  const [state, setState] = useState({ present: initial, past: [] as T[], future: [] as T[] });
  const last = useRef<{ key: string; at: number } | null>(null);

  const apply = useCallback((fn: (current: T) => T, coalesceKey?: string) => {
    setState((s) => {
      const next = fn(s.present);
      if (next === s.present) return s;
      const now = Date.now();
      const coalesce = coalesceKey && last.current?.key === coalesceKey && now - last.current.at < 1200;
      last.current = coalesceKey ? { key: coalesceKey, at: now } : null;
      if (coalesce) return { ...s, present: next };
      return { present: next, past: [...s.past, s.present].slice(-LIMIT), future: [] };
    });
  }, []);

  const undo = useCallback(() => {
    last.current = null;
    setState((s) => (s.past.length ? { present: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [s.present, ...s.future] } : s));
  }, []);

  const redo = useCallback(() => {
    last.current = null;
    setState((s) => (s.future.length ? { present: s.future[0], past: [...s.past, s.present], future: s.future.slice(1) } : s));
  }, []);

  return { present: state.present, apply, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}
