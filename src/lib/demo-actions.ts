'use server';

import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { auth } from './auth';
import type { SignInState } from './auth-actions';
import { db } from './db';
import { DEMO_EMAIL, DEMO_PASSWORD } from './demo';
import { resetDemo } from './demo-reset';
import { requestOrigin } from './origin';
import { requireUser } from './session';

/** The owner creates the demo account, or puts its sample items back right away. */
export async function resetDemoNow() {
  const user = await requireUser();
  if (user.role !== 'owner') notFound();
  await resetDemo(await requestOrigin());
  revalidatePath('/users');
}

/** "Try the demo": signs in to the demo account without typing its public password. */
export async function signInDemo(): Promise<SignInState> {
  const demo = await db.user.findUnique({ where: { email: DEMO_EMAIL }, select: { role: true } });
  if (demo?.role !== 'demo') return { error: 'demo', email: '' };
  await auth.api.signInEmail({
    body: { email: DEMO_EMAIL, password: DEMO_PASSWORD },
    headers: await headers(),
  });
  redirect('/items');
}
