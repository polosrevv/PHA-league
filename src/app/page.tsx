import { redirect } from 'next/navigation';

// The site starts on the NA league.
export default function Home() {
  redirect('/na');
}
