import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#090A0D] px-6 text-center">
      <div className="surface-card max-w-md rounded-lg p-8">
        <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">404</p>
        <h1 className="mt-2 text-xl font-semibold text-white">Page Not Found</h1>
        <p className="mt-2 text-xs text-zinc-400">
          The requested SIGNAL intelligence view could not be located.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center justify-center rounded-md bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white"
        >
          Return to Dashboard
        </Link>
      </div>
    </main>
  );
}
