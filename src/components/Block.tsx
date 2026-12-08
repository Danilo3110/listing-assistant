import type { ReactNode } from 'react';

/**
 * A titled part of a card, with an optional action on the right of its title and a mark on its
 * left (the step number in the posting guide).
 */
export function Block({
  title,
  action,
  mark,
  children,
}: {
  title: string;
  action?: ReactNode;
  mark?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="border-t border-line pt-4 first:border-t-0 first:pt-0">
      <div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex items-center gap-2.5">
          {mark}
          <h3 className="text-[0.82rem] font-bold tracking-wide text-muted uppercase">{title}</h3>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}
