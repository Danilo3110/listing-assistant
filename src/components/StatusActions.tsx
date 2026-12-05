'use client';

import { useActionState, useState } from 'react';
import { BadgeCheck, LoaderCircle, RotateCcw, Send, Undo2 } from 'lucide-react';
import type { ItemStatus } from '@/generated/prisma/enums';
import { useI18n } from '@/i18n/client';
import { changeStatus, type StatusFormState } from '@/lib/item-actions';
import { ghostButton, input, primaryButton } from './styles';

type Props = { itemId: number; status: ItemStatus; hasListing: boolean; price: number | null };

const INITIAL: StatusFormState = { error: null };

export default function StatusActions({ itemId, status, hasListing, price }: Props) {
  const [state, formAction, pending] = useActionState(changeStatus.bind(null, itemId), INITIAL);
  const [selling, setSelling] = useState(false);
  const { m } = useI18n();

  return (
    <div className="grid gap-3">
      {selling ? (
        <form action={formAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="status" value="SOLD" />
          <div className="min-w-40 flex-1">
            <label htmlFor="soldPrice" className="mb-1.5 block text-[0.88rem] font-bold">
              {m.status.soldQuestion}
            </label>
            <div className="relative">
              <input
                id="soldPrice"
                name="soldPrice"
                inputMode="numeric"
                defaultValue={price ?? ''}
                autoComplete="off"
                className={`${input} pr-14`}
              />
              <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[0.9rem] text-muted">
                {m.common.currency}
              </span>
            </div>
          </div>
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending && <LoaderCircle size={18} aria-hidden="true" className="animate-spin" />}
            {m.common.save}
          </button>
          <button type="button" onClick={() => setSelling(false)} className={ghostButton}>
            {m.common.cancel}
          </button>
        </form>
      ) : (
        <form action={formAction} className="flex flex-wrap gap-2">
          {status === 'READY' && (
            <button
              type="submit"
              name="status"
              value="POSTED"
              disabled={pending}
              className={primaryButton}
            >
              <Send size={17} aria-hidden="true" />
              {m.status.posted}
            </button>
          )}
          {status !== 'SOLD' && (
            <button type="button" onClick={() => setSelling(true)} className={ghostButton}>
              <BadgeCheck size={17} aria-hidden="true" />
              {m.status.sold}
            </button>
          )}
          {status === 'READY' && hasListing && (
            <button
              type="submit"
              name="status"
              value="WAITING"
              disabled={pending}
              className={ghostButton}
            >
              <RotateCcw size={17} aria-hidden="true" />
              {m.status.reprocess}
            </button>
          )}
          {status === 'POSTED' && (
            <button
              type="submit"
              name="status"
              value="READY"
              disabled={pending}
              className={ghostButton}
            >
              <Undo2 size={17} aria-hidden="true" />
              {m.status.notPosted}
            </button>
          )}
          {status === 'SOLD' && (
            <button
              type="submit"
              name="status"
              value={hasListing ? 'POSTED' : 'WAITING'}
              disabled={pending}
              className={ghostButton}
            >
              <Undo2 size={17} aria-hidden="true" />
              {m.status.notSold}
            </button>
          )}
        </form>
      )}
      {state.error && (
        <p role="alert" className="text-[0.9rem] font-semibold text-danger">
          {m.status.errors[state.error]}
        </p>
      )}
    </div>
  );
}
