import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import AuthPage from '@/components/AuthPage';
import LoginForm, { DemoSignIn } from '@/components/LoginForm';
import { getI18n } from '@/i18n/server';
import { getUser } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.login.title, robots: { index: false } };
}

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  if (await getUser()) redirect('/items');
  const { reset } = await searchParams;
  return (
    <AuthPage>
      <LoginForm passwordChanged={reset === '1'} />
      <DemoSignIn />
    </AuthPage>
  );
}
