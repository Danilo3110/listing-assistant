import type { Metadata } from 'next';
import AuthPage from '@/components/AuthPage';
import CodeForm from '@/components/CodeForm';
import { getI18n } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.loginCode.title, robots: { index: false } };
}

export default function LoginCodePage() {
  return (
    <AuthPage>
      <CodeForm />
    </AuthPage>
  );
}
