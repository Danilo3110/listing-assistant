import type { Metadata } from 'next';
import AuthPage from '@/components/AuthPage';
import JoinForm from '@/components/JoinForm';
import InvalidLink from '@/components/InvalidLink';
import { getI18n } from '@/i18n/server';
import { findInvite } from '@/lib/invites';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.join.title, robots: { index: false, follow: false } };
}

export default async function JoinPage({ params }: PageProps<'/join/[token]'>) {
  const { token } = await params;
  const [invite, { m }] = await Promise.all([findInvite(token, 'SIGNUP'), getI18n()]);
  return (
    <AuthPage>
      {invite ? (
        <JoinForm mode="join" token={token} />
      ) : (
        <InvalidLink title={m.join.invalidTitle} text={m.join.invalidText} back={m.join.home} />
      )}
    </AuthPage>
  );
}
