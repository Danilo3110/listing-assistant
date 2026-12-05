'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from './db';
import { requireUser } from './session';
import { SETTINGS_MAX } from './settings';

export type SettingsState = { status: 'idle' | 'saved' | 'invalid' };

const text = (max: number) => z.string().trim().max(max);

const settingsSchema = z.object({
  city: text(SETTINGS_MAX.city),
  pickup: z.boolean(),
  shipping: z.boolean(),
  fitHeight: text(SETTINGS_MAX.fitHeight),
  fitWeight: text(SETTINGS_MAX.fitWeight),
  build: text(SETTINGS_MAX.build),
  footer: text(SETTINGS_MAX.footer),
});

export async function saveSettings(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const user = await requireUser();
  const result = settingsSchema.safeParse({
    city: String(formData.get('city') ?? ''),
    pickup: formData.get('pickup') === 'on',
    shipping: formData.get('shipping') === 'on',
    fitHeight: String(formData.get('fitHeight') ?? ''),
    fitWeight: String(formData.get('fitWeight') ?? ''),
    build: String(formData.get('build') ?? ''),
    footer: String(formData.get('footer') ?? ''),
  });
  if (!result.success) return { status: 'invalid' };

  await db.settings.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...result.data },
    update: result.data,
  });
  revalidatePath('/settings');
  return { status: 'saved' };
}
