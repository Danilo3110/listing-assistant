'use client';

import { createContext, use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { FLASH_COOKIE, isFlashKey } from '@/lib/flash';

export type ToastInput = {
  tone: 'success' | 'error';
  text: string;
  /** A link after the text, e.g. to the item just saved. */
  link?: { href: string; label: string };
  /** A toast replaces the one of its group, e.g. one per copy button. */
  group?: string;
};

type Toast = ToastInput & { id: number };

/** Errors stay until closed: they usually need reading. */
const SUCCESS_MS = 4000;
const MAX_TOASTS = 3;

const ToastContext = createContext<(toast: ToastInput) => void>(() => {});

/** Shows a notice at the top of the screen. */
export function useToast() {
  return use(ToastContext);
}

function readFlash() {
  const prefix = `${FLASH_COOKIE}=`;
  const value = document.cookie
    .split('; ')
    .find((cookie) => cookie.startsWith(prefix))
    ?.slice(prefix.length);
  if (value) document.cookie = `${FLASH_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
  return value;
}

/** Notices for every action, and the one-time ones a redirecting action leaves (lib/flash). */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { m } = useI18n();
  const pathname = usePathname();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (input: ToastInput) => {
      const id = ++counter.current;
      setToasts((current) =>
        [
          ...current.filter((toast) => !input.group || toast.group !== input.group),
          { ...input, id },
        ].slice(-MAX_TOASTS),
      );
      if (input.tone === 'success') {
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), SUCCESS_MS),
        );
      }
    },
    [dismiss],
  );

  useEffect(() => {
    const running = timers.current;
    return () => running.forEach(clearTimeout);
  }, []);

  // Checked on every page change: the redirect that set it is one.
  useEffect(() => {
    const key = readFlash();
    if (isFlashKey(key)) show({ tone: 'success', text: m.toast.flash[key] });
  }, [pathname, show, m]);

  return (
    <ToastContext value={show}>
      {children}
      <section
        aria-label={m.toast.region}
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-50 flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex w-full max-w-md animate-toast-in items-start gap-3 rounded-2xl py-3 pr-2 pl-4 text-[0.95rem] font-semibold shadow-toast ${
              toast.tone === 'error' ? 'bg-danger text-on-danger' : 'bg-primary text-on-primary'
            }`}
          >
            {toast.tone === 'error' ? (
              <CircleAlert size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
            ) : (
              <CircleCheck size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
            )}
            <p className="min-w-0 flex-1 self-center">
              {toast.text}
              {toast.link && (
                <>
                  {' '}
                  <Link
                    href={toast.link.href}
                    onClick={() => dismiss(toast.id)}
                    className="font-extrabold whitespace-nowrap underline underline-offset-2"
                  >
                    {toast.link.label}
                  </Link>
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label={m.toast.close}
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition hover:bg-black/15"
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>
        ))}
      </section>
    </ToastContext>
  );
}
