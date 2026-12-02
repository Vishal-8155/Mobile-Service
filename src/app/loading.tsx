export default function Loading() {
  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <div className="h-16 border-b border-zinc-200 bg-white" />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8 animate-pulse">
        <div className="h-56 rounded-3xl bg-zinc-200/70" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="h-72 rounded-2xl border border-zinc-200 bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}
