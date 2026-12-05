import type { ReactNode } from 'react';

/** A titled part of a card, with an optional action on the right of its title. */
export function Block({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="border-t border-line pt-4 first:border-t-0 first:pt-0">
      <div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h3 className="text-[0.82rem] font-bold tracking-wide text-muted uppercase">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}
