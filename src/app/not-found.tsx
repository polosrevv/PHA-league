import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="container empty">
      <h1>Page not found</h1>
      <p>That page doesn&apos;t exist.</p>
      <Link href="/">Back to the home page</Link>
    </main>
  );
}
