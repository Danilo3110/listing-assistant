import { BadgeCheck, Camera, ChevronDown, Send, type LucideIcon } from 'lucide-react';
import { getI18n } from '@/i18n/server';
import { requireUser } from '@/lib/session';

/**
 * The app's three steps, in a few lines: on an empty list, folded on the demo's list, and in
 * Settings. Only the owner's items go to the AI agent, so the first step differs for others.
 */
export default async function HowItWorks({ collapsed = false }: { collapsed?: boolean }) {
  const [{ m, rich }, user] = await Promise.all([getI18n(), requireUser()]);
  const text = m.howItWorks;
  const steps: { icon: LucideIcon; title: string; body: React.ReactNode }[] = [
    {
      icon: Camera,
      title: text.prep.title,
      body:
        user.role === 'owner'
          ? rich(text.prep.text, { command: <strong>{m.items.command}</strong> })
          : text.prep.textSelf,
    },
    { icon: Send, title: text.post.title, body: text.post.text },
    { icon: BadgeCheck, title: text.sell.title, body: text.sell.text },
  ];

  const list = (
    <ol className="grid gap-3 sm:grid-cols-3">
      {steps.map(({ icon: Icon, title, body }, index) => (
        <li key={title} className="grid content-start gap-1.5 rounded-2xl bg-paper p-4">
          <p className="flex items-center gap-2 font-bold">
            <span className="grid size-8 place-items-center rounded-full bg-primary-soft text-primary">
              <Icon size={17} aria-hidden="true" />
            </span>
            <span>
              {index + 1}. {title}
            </span>
          </p>
          <p className="text-[0.9rem] leading-snug text-muted">{body}</p>
        </li>
      ))}
    </ol>
  );

  if (collapsed) {
    return (
      <details className="group rounded-[18px] border border-line bg-surface px-4 py-2 open:pb-4 sm:px-5">
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 font-bold [&::-webkit-details-marker]:hidden">
          {text.title}
          <ChevronDown
            size={18}
            aria-hidden="true"
            className="shrink-0 text-muted transition group-open:rotate-180"
          />
        </summary>
        <p className="mt-1 mb-3 text-[0.92rem] text-muted">{text.intro}</p>
        {list}
      </details>
    );
  }

  return (
    <section
      aria-labelledby="how-title"
      className="grid gap-3 rounded-[18px] border border-line bg-surface p-4 sm:p-6"
    >
      <div>
        <h2 id="how-title" className="text-lg">
          {text.title}
        </h2>
        <p className="mt-1 text-[0.92rem] text-muted">{text.intro}</p>
      </div>
      {list}
    </section>
  );
}
