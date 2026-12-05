'use client';

import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { LoaderCircle } from 'lucide-react';

type Props = { className: string; children: ReactNode; name?: string; value?: string };

// useFormStatus gives a server-rendered form a pending state without making it a Client Component.
export default function SubmitButton({ className, children, name, value }: Props) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} disabled={pending} className={className}>
      {pending && <LoaderCircle size={18} aria-hidden="true" className="animate-spin" />}
      {children}
    </button>
  );
}
