"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="font-display text-2xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">The page could not be loaded. Please try again.</p>
      <button className="btn-primary mt-5" onClick={reset}>Try again</button>
    </div>
  );
}
