export default function AccountLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="h-36 animate-pulse rounded-2xl bg-zinc-200" />
        <div className="h-36 animate-pulse rounded-2xl bg-zinc-200" />
      </div>
      <div className="h-56 w-full animate-pulse rounded-2xl bg-zinc-200" />
    </div>
  );
}
