'use client';

import { GripVertical } from 'lucide-react';

type Props = React.ComponentProps<'button'> & { label: string };

/** A tile's number, doubling as its handle for dragging (useDragOrder). */
export default function DragHandle({ label, children, ...props }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className="absolute top-1.5 left-1.5 inline-flex h-8 cursor-grab touch-none items-center gap-0.5 rounded-full bg-black/60 pr-2.5 pl-1 text-[0.75rem] font-bold text-white transition select-none hover:bg-black/80 active:cursor-grabbing"
    >
      <GripVertical size={16} aria-hidden="true" />
      {children}
    </button>
  );
}

/** Classes for a tile that is being dragged. */
export const draggingTile = 'z-10 scale-[1.04] shadow-lg ring-3 ring-primary';
