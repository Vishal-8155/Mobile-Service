export default function MobilesLoading() {
  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <div className="h-16 border-b border-zinc-200 bg-white" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-pulse">
        <div className="h-8 w-64 rounded-lg bg-zinc-200" />
        <div className="mt-2 h-4 w-96 max-w-full rounded-md bg-zinc-200/70" />
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-80 rounded-2xl border border-zinc-200 bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}
