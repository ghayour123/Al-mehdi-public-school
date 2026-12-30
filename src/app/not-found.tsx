import Link from "next/link";
export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="font-display text-4xl ">Page not found</h1>
      <p className="mt-2 text-sm text-muted">It does not exist, or your account cannot open it.</p>
      <Link className="btn-primary mt-6" href="/">Go to home page</Link>
    </div>
  );
}
