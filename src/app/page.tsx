import Link from 'next/link';
import { Camera, ClipboardCheck, Lock, LogIn, Ruler, Sparkles } from 'lucide-react';
import DemoButton from '@/components/DemoButton';
import Logo from '@/components/Logo';
import Preferences from '@/components/Preferences';
import StatusBadge from '@/components/StatusBadge';
import { ghostButton, primaryButton } from '@/components/styles';
import type { Messages } from '@/i18n/messages/sr';
import { getI18n, getTheme } from '@/i18n/server';

const REPO_URL = 'https://github.com/Danilo3110/listing-assistant';
const STEP_ICONS = [Camera, Sparkles, ClipboardCheck];

function ListingPreview({ text }: { text: Messages['landing']['preview'] }) {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-sm">
      <div className="absolute -inset-6 -z-10 rounded-[40px] bg-primary-soft blur-2xl" />
      <div className="overflow-hidden rounded-[22px] border border-line bg-surface shadow-soft">
        <div className="relative aspect-[4/3] bg-[linear-gradient(135deg,#2b3a36_0%,#1e5a48_55%,#c85a24_140%)]">
          <div className="absolute inset-x-[22%] top-[14%] bottom-[10%] rounded-t-[42%] rounded-b-2xl bg-[#11201b]/70 ring-1 ring-white/10" />
          <StatusBadge
            status="READY"
            className="absolute top-3 left-3 shadow-sm ring-1 ring-black/5"
          />
          <span className="absolute right-3 bottom-3 rounded-full bg-black/55 px-2.5 py-0.5 text-[0.72rem] font-bold text-white">
            {text.cover}
          </span>
        </div>
        <div className="grid gap-2 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-bold">{text.title}</p>
            <span className="shrink-0 text-[1.15rem] font-extrabold text-accent">{text.price}</span>
          </div>
          <p className="text-[0.88rem] text-muted">{text.text}</p>
          <div className="mt-1 flex gap-2">
            <span className="rounded-full border border-line-strong px-3 py-1 text-[0.78rem] font-bold">
              {text.copyTitle}
            </span>
            <span className="rounded-full border border-line-strong px-3 py-1 text-[0.78rem] font-bold">
              {text.copyDescription}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function HomePage() {
  const [{ m, format }, theme] = await Promise.all([getI18n(), getTheme()]);
  const text = m.landing;

  return (
    <div className="flex min-h-svh flex-col">
      <header className="container flex h-18 items-center justify-between gap-2">
        <Logo />
        <div className="flex items-center gap-2">
          <Preferences theme={theme} />
          <Link href="/login" className={`${ghostButton} max-sm:px-4`}>
            <LogIn size={17} aria-hidden="true" />
            <span className="max-[420px]:sr-only">{m.nav.signIn}</span>
          </Link>
        </div>
      </header>

      <main id="main" className="flex-1">
        <section className="container grid items-center gap-12 py-10 md:grid-cols-[1.1fr_1fr] md:py-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-[0.85rem] font-bold text-accent">
              <Ruler size={15} aria-hidden="true" />
              {text.badge}
            </p>
            <h1 className="mt-4 text-[2.3rem] sm:text-[3.1rem]">{text.title}</h1>
            <p className="mt-4 max-w-xl text-[1.1rem] text-muted">{text.intro}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/login" className={primaryButton}>
                <LogIn size={18} aria-hidden="true" />
                {text.signIn}
              </Link>
              <DemoButton label={text.demo} />
              <a href={REPO_URL} className={ghostButton} target="_blank" rel="noopener noreferrer">
                {text.github}
              </a>
            </div>
            <p className="mt-3 text-[0.9rem] text-muted">{text.demoHint}</p>
            <p className="mt-5 inline-flex items-center gap-2 text-[0.9rem] text-muted">
              <Lock size={15} aria-hidden="true" />
              {text.private}
            </p>
          </div>
          <ListingPreview text={text.preview} />
        </section>

        <section aria-labelledby="steps-title" className="container pb-16 md:pb-24">
          <h2 id="steps-title" className="text-[1.6rem]">
            {text.stepsTitle}
          </h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {text.steps.map(({ title, text: body }, index) => {
              const Icon = STEP_ICONS[index];
              return (
                <li key={title} className="rounded-[18px] border border-line bg-surface p-5">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span className="text-[0.85rem] font-bold text-muted">
                      {format(text.step, { number: index + 1 })}
                    </span>
                  </div>
                  <h3 className="mt-4 text-[1.15rem]">{title}</h3>
                  <p className="mt-1.5 text-muted">{body}</p>
                </li>
              );
            })}
          </ol>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="container flex flex-wrap items-center justify-between gap-3 py-6 text-[0.88rem] text-muted">
          <p>{text.footer}</p>
          <a
            href={REPO_URL}
            className="font-bold hover:text-ink"
            target="_blank"
            rel="noopener noreferrer"
          >
            github.com/Danilo3110/listing-assistant
          </a>
        </div>
      </footer>
    </div>
  );
}
