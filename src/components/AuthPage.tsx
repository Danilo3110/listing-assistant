import Logo from './Logo';
import Preferences from './Preferences';
import { getTheme } from '@/i18n/server';

/** The centred card layout of the sign-in, invitation and new-password pages. */
export default async function AuthPage({ children }: { children: React.ReactNode }) {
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
        {children}
      </div>
    </main>
  );
}
