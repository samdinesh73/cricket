import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md rounded-md border border-zinc-200 bg-white p-8 text-center">
      <h1 className="text-lg font-bold text-zinc-900">Page not found</h1>
      <p className="mt-1 text-sm text-zinc-500">
        The requested page could not be found.
      </p>
      <Link
        href="/"
        className="mt-4 inline-block rounded-md bg-[#14532d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
      >
        Back to Matches
      </Link>
    </div>
  );
}
