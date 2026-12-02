export default function MobilesLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="h-8 w-56 animate-pulse rounded-xl bg-zinc-200" />
      <div className="h-20 w-full animate-pulse rounded-2xl bg-zinc-200" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-72 animate-pulse rounded-2xl bg-zinc-200" />
        ))}
      </div>
    </div>
  );
}
