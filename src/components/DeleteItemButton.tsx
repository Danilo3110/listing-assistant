'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { deleteItem } from '@/lib/item-actions';
import SubmitButton from './SubmitButton';
import { dangerButton, ghostButton } from './styles';

/** Two steps, so a stray tap doesn't delete an item and its photos. */
export default function DeleteItemButton({ itemId }: { itemId: number }) {
  const [confirming, setConfirming] = useState(false);
  const { m } = useI18n();

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={dangerButton}>
        <Trash2 size={17} aria-hidden="true" />
        {m.item.delete}
      </button>
    );
  }
  return (
    <form action={deleteItem.bind(null, itemId)} className="flex flex-wrap items-center gap-2">
      <span className="text-[0.9rem] font-semibold">{m.item.deleteConfirm}</span>
      <SubmitButton className={`${dangerButton} bg-danger-soft`}>{m.item.deleteYes}</SubmitButton>
      <button type="button" autoFocus onClick={() => setConfirming(false)} className={ghostButton}>
        {m.item.deleteNo}
      </button>
    </form>
  );
}
