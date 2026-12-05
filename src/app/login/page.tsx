import type { Metadata } from 'next';
import AuthPage from '@/components/AuthPage';
import LoginForm, { DemoSignIn } from '@/components/LoginForm';
import { getI18n } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.login.title, robots: { index: false } };
}

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { reset } = await searchParams;
  return (
    <AuthPage>
      <LoginForm passwordChanged={reset === '1'} />
      <DemoSignIn />
    </AuthPage>
  );
}
