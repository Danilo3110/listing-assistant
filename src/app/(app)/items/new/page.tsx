import type { Metadata } from 'next';
import ItemForm from '@/components/ItemForm';
import { getI18n } from '@/i18n/server';
import { emptyFormValues } from '@/lib/item';
import { requireUser } from '@/lib/session';
import { usesBlob } from '@/lib/storage';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.form.newTitle };
}

export default async function NewItemPage() {
  const [user, { m }] = await Promise.all([requireUser(), getI18n()]);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-[1.7rem]">{m.form.newTitle}</h1>
      <p className="mt-1 mb-5 text-muted">{m.form.newIntro}</p>
      <ItemForm
        initialValues={emptyFormValues()}
        directUpload={usesBlob()}
        demo={user.role === 'demo'}
      />
    </div>
  );
}
