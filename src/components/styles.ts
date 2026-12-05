// Shared class strings. Colors are theme variables from globals.css, so they fit both themes.

export const card = 'rounded-[18px] border border-line bg-surface p-4 sm:p-6';

export const label = 'mb-1.5 block text-[0.9rem] font-bold';

export const hint = 'mt-1.5 text-[0.82rem] leading-snug text-muted';

export const fieldError = 'mt-1.5 text-[0.85rem] font-semibold text-danger';

export const input =
  'min-h-12 w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-base transition placeholder:text-muted/70 hover:border-muted/60 focus:border-primary focus:ring-4 focus:ring-primary/15 focus:outline-none aria-invalid:border-danger';

export const button =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[0.95rem] font-bold whitespace-nowrap transition disabled:cursor-progress disabled:opacity-70';

export const primaryButton = `${button} bg-primary text-on-primary hover:bg-primary-dark`;

export const ghostButton = `${button} border-[1.5px] border-line-strong bg-surface text-ink hover:border-primary`;

/** A form's error message box. */
export const errorAlert =
  'rounded-xl bg-danger-soft px-4 py-3 text-[0.92rem] font-semibold text-danger';

export const dangerButton = `${button} border-[1.5px] border-danger/40 bg-surface text-danger hover:border-danger hover:bg-danger-soft`;

export const chip =
  'inline-flex min-h-10 cursor-pointer items-center rounded-full border-[1.5px] border-line-strong bg-field px-3.5 text-[0.92rem] font-semibold transition hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-on-primary';

export const iconButton =
  'inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-muted transition hover:bg-sunken hover:text-ink';
