import type { Metadata } from 'next';
import AuthPage from '@/components/AuthPage';
import InvalidLink from '@/components/InvalidLink';
import JoinForm from '@/components/JoinForm';
import { getI18n } from '@/i18n/server';
import { findInvite } from '@/lib/invites';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.join.resetTitle, robots: { index: false, follow: false } };
}

export default async function ResetPage({ params }: PageProps<'/reset/[token]'>) {
  const { token } = await params;
  const [invite, { m }] = await Promise.all([findInvite(token, 'RESET'), getI18n()]);
  return (
    <AuthPage>
      {invite?.user ? (
        <JoinForm mode="reset" token={token} email={invite.user.email} />
      ) : (
        <InvalidLink title={m.join.invalidTitle} text={m.join.invalidText} back={m.join.home} />
      )}
    </AuthPage>
  );
}
