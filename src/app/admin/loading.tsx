export default function AdminLoading() {
  return (
    <div className="min-h-screen flex bg-[#FAFAFA] animate-pulse">
      <div className="hidden lg:block w-60 border-r border-zinc-200 bg-white p-4 space-y-3">
        <div className="h-9 rounded-lg bg-zinc-200" />
        <div className="pt-4 space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-8 rounded-xl bg-zinc-100" />
          ))}
        </div>
      </div>
      <div className="flex-1 p-6 sm:p-8 space-y-6">
        <div className="h-8 w-56 rounded-lg bg-zinc-200" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl border border-zinc-200 bg-white" />
          ))}
        </div>
        <div className="h-72 rounded-2xl border border-zinc-200 bg-white" />
      </div>
    </div>
  );
}
