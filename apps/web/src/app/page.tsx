import { redirect } from 'next/navigation';

// ORBIT has no marketing page yet. The signed-in area decides where to go next.
export default function Home() {
  redirect('/today');
}
