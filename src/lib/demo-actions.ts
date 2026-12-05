'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { auth } from './auth';
import type { SignInState } from './auth-actions';
import { db } from './db';
import { DEMO_EMAIL, DEMO_PASSWORD } from './demo';
import { resetDemo } from './demo-reset';
import { requestOrigin } from './origin';
import { requireOwner } from './session';

/** Owner only: creates the demo account or resets it now. */
export async function resetDemoNow() {
  await requireOwner();
  await resetDemo(await requestOrigin());
  revalidatePath('/admin/users');
}

/** "Try the demo": signs in without typing the public password. */
export async function signInDemo(): Promise<SignInState> {
  const demo = await db.user.findUnique({ where: { email: DEMO_EMAIL }, select: { role: true } });
  if (demo?.role !== 'demo') return { error: 'demo', email: '' };
  await auth.api.signInEmail({
    body: { email: DEMO_EMAIL, password: DEMO_PASSWORD },
    headers: await headers(),
  });
  redirect('/items');
}
