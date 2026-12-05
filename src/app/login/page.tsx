import type { Metadata } from 'next';
import LoginForm from '@/components/LoginForm';
import Logo from '@/components/Logo';
import Preferences from '@/components/Preferences';
import { getI18n, getTheme } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.login.title, robots: { index: false } };
}

export default async function LoginPage() {
  const theme = await getTheme();
  return (
    <main className="relative grid min-h-svh place-items-center px-5 py-12">
      <div className="absolute top-4 right-4">
        <Preferences theme={theme} />
      </div>
      <div className="grid w-full max-w-sm gap-6">
        <div className="flex justify-center">
          <Logo />
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
