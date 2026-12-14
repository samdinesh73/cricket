"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f5f6f4] p-6 text-zinc-900">
        <div className="mx-auto max-w-md rounded-md border border-zinc-200 bg-white p-6 text-center">
          <h2 className="text-lg font-bold text-zinc-900">
            Something went wrong
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            {error.message || "An unexpected error occurred."}
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-4 rounded-md bg-[#14532d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
