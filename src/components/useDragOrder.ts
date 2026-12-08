'use client';

import { useEffect, useRef, useState } from 'react';

/** A copy of the list with one entry moved. */
export function moveItem<T>(list: T[], from: number, to: number) {
  const next = [...list];
  const [entry] = next.splice(from, 1);
  next.splice(to, 0, entry);
  return next;
}

const KEY_STEPS: Record<string, (index: number, last: number) => number> = {
  ArrowLeft: (index) => index - 1,
  ArrowUp: (index) => index - 1,
  ArrowRight: (index) => index + 1,
  ArrowDown: (index) => index + 1,
  Home: () => 0,
  End: (_index, last) => last,
};

/**
 * Reorders a grid of tiles marked with `data-drag-key`. A tile's handle drags with a finger, the
 * mouse drags the whole tile (a finger on the tile still scrolls the page), and arrow keys on the
 * handle move it one place. `onMoved` gets the new index when a move ends, for announcing it.
 */
export function useDragOrder(
  keys: string[],
  move: (from: number, to: number) => void,
  onMoved: (index: number) => void,
) {
  const [dragging, setDragging] = useState<string | null>(null);
  // Window listeners outlive a render: they read the latest list and callbacks from here.
  const latest = useRef({ keys, move, onMoved });
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => {
    latest.current = { keys, move, onMoved };
  });
  useEffect(() => () => stop.current?.(), []);

  function begin(event: React.PointerEvent, key: string) {
    event.preventDefault();
    stop.current?.();
    setDragging(key);
    const pointer = event.pointerId;

    function follow(moveEvent: PointerEvent) {
      if (moveEvent.pointerId !== pointer) return;
      const over = document
        .elementFromPoint(moveEvent.clientX, moveEvent.clientY)
        ?.closest<HTMLElement>('[data-drag-key]')?.dataset.dragKey;
      const current = latest.current;
      const from = current.keys.indexOf(key);
      const to = over ? current.keys.indexOf(over) : -1;
      if (from < 0 || to < 0 || from === to) return;
      current.move(from, to);
      // Moves can come faster than renders: the next one builds on this one.
      latest.current = { ...current, keys: moveItem(current.keys, from, to) };
    }

    function end(endEvent: PointerEvent) {
      if (endEvent.pointerId !== pointer) return;
      finish();
      const index = latest.current.keys.indexOf(key);
      if (index >= 0) latest.current.onMoved(index);
    }

    function finish() {
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      stop.current = null;
      setDragging(null);
    }

    window.addEventListener('pointermove', follow);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    stop.current = finish;
  }

  return {
    dragging,
    tileProps: (key: string) => ({
      'data-drag-key': key,
      onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
        const target = event.target as HTMLElement;
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        if (target.closest('button, a, input')) return;
        begin(event, key);
      },
    }),
    handleProps: (key: string) => ({
      onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        begin(event, key);
      },
      onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
        const step = KEY_STEPS[event.key];
        const from = keys.indexOf(key);
        if (!step || from < 0) return;
        const to = step(from, keys.length - 1);
        event.preventDefault();
        if (to < 0 || to >= keys.length || to === from) return;
        move(from, to);
        onMoved(to);
      },
    }),
  };
}
