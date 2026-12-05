'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useI18n } from '@/i18n/client';

// The Clipboard API needs a secure context (https or localhost); plain http uses execCommand.
async function copyToClipboard(text: string) {
  if (window.isSecureContext && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // use the fallback below
    }
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  area.setSelectionRange(0, text.length);
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  area.remove();
  return copied;
}

export default function CopyButton({ text, label }: { text: string; label?: string }) {
  const { m } = useI18n();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    setState((await copyToClipboard(text)) ? 'copied' : 'failed');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2200);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-line-strong bg-surface px-4 text-[0.9rem] font-bold transition hover:border-primary data-[state=copied]:border-primary data-[state=copied]:bg-primary-soft data-[state=copied]:text-primary"
      data-state={state}
    >
      {state === 'copied' ? (
        <Check size={17} aria-hidden="true" />
      ) : (
        <Copy size={17} aria-hidden="true" />
      )}
      <span aria-live="polite">
        {state === 'copied'
          ? m.common.copied
          : state === 'failed'
            ? m.common.copyManually
            : (label ?? m.common.copy)}
      </span>
    </button>
  );
}
