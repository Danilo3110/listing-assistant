import Link from 'next/link';
import { SITE_NAME } from '@/lib/site';
import LogoMark from './LogoMark';

export default function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 font-extrabold tracking-tight">
      <LogoMark className="size-9 shrink-0" />
      {/* The narrowest phones need this room for the header controls. */}
      <span className="text-[1.08rem] max-[359px]:sr-only">{SITE_NAME}</span>
    </Link>
  );
}
