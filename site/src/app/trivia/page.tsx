import { redirect } from 'next/navigation';

// The story now lives inside each full invitation, sent only to guests who may see it.
export default function Page() {
  redirect('/');
}
