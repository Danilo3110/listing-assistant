import Link from 'next/link';
import { Tag } from 'lucide-react';
import { SITE_NAME } from '@/lib/site';

export default function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 font-extrabold tracking-tight">
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-on-primary">
        <Tag size={18} strokeWidth={2.4} aria-hidden="true" />
      </span>
      {/* On the narrowest phones the header needs the room for the controls. */}
      <span className="text-[1.08rem] max-[359px]:sr-only">{SITE_NAME}</span>
    </Link>
  );
}
