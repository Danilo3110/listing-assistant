import { permanentRedirect } from 'next/navigation';

// The users page moved into the admin area.
export default function UsersPage() {
  permanentRedirect('/admin/users');
}
