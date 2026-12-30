export default function Loading() {
  return (
    <div className="space-y-4 p-6" role="status" aria-label="Loading">
      <div className="skeleton h-9 w-56" />
      <div className="grid gap-4 sm:grid-cols-3"><div className="skeleton h-28" /><div className="skeleton h-28" /><div className="skeleton h-28" /></div>
      <div className="skeleton h-72" />
    </div>
  );
}
