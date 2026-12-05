import Link from 'next/link';
import { card, ghostButton } from './styles';

/** Shown for an invitation or new-password link that expired or was already used. */
export default function InvalidLink({
  title,
  text,
  back,
}: {
  title: string;
  text: string;
  back: string;
}) {
  return (
    <div className={`${card} grid gap-3 shadow-soft`}>
      <h1 className="text-[1.5rem]">{title}</h1>
      <p className="text-muted">{text}</p>
      <Link href="/" className={`${ghostButton} justify-self-start`}>
        {back}
      </Link>
    </div>
  );
}
