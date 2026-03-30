export default function PendingNotesSkeleton() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
      <div className="mb-3 h-4 w-56 animate-pulse rounded bg-amber-200" />
      <div className="space-y-2">
        {[0, 1].map((row) => (
          <div
            key={row}
            className="rounded-lg border border-amber-200 bg-white p-3"
          >
            <div className="h-3 w-40 animate-pulse rounded bg-slate-200" />
            <div className="mt-2 h-3 w-28 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
