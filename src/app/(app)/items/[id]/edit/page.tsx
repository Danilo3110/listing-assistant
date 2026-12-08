import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ItemForm from '@/components/ItemForm';
import { getI18n } from '@/i18n/server';
import { CATEGORIES } from '@/lib/catalog';
import { getItem, toFormValues } from '@/lib/items';
import { requireUser } from '@/lib/session';
import { usesBlob } from '@/lib/storage';

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.form.editTitle };
}

export default async function EditItemPage({ params }: PageProps<'/items/[id]/edit'>) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [item, { m }, user] = await Promise.all([getItem(id), getI18n(), requireUser()]);
  const { listing } = item;

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-[1.7rem]">{m.form.editTitle}</h1>
      <p className="mt-1 mb-5 text-muted">
        {item.status === 'READY' ? m.form.editIntroReady : m.form.editIntro}
      </p>
      <ItemForm
        itemId={item.id}
        initialValues={toFormValues(item)}
        initialPhotoIds={item.originals.map((photo) => photo.id)}
        initialFinals={item.finals.map((photo) => photo.id)}
        initialListing={
          listing
            ? {
                title: listing.title,
                description: listing.description,
                price: String(listing.price),
                kpCategory: listing.kpCategory ?? CATEGORIES[item.category].kpCategory ?? '',
              }
            : undefined
        }
        directUpload={usesBlob()}
        demo={user.role === 'demo'}
      />
    </div>
  );
}
