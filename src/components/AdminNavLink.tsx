import { getUser } from '@/lib/session';
import { NavItem } from './NavLinks';

/** The Admin menu link, for the owner only. Streams in after the rest of the menu. */
export default async function AdminNavLink({ place }: { place: 'top' | 'bottom' }) {
  const user = await getUser();
  if (user?.role !== 'owner') return null;
  return <NavItem name="admin" place={place} />;
}
