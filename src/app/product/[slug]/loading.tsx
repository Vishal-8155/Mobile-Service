export default function ProductDetailLoading() {
  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <div className="h-16 border-b border-zinc-200 bg-white" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-pulse">
        <div className="h-4 w-48 rounded bg-zinc-200 mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 aspect-[4/3] rounded-3xl border border-zinc-200 bg-white" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-6 w-24 rounded-full bg-zinc-200" />
            <div className="h-9 w-3/4 rounded-lg bg-zinc-200" />
            <div className="h-10 w-40 rounded-lg bg-zinc-200" />
            <div className="h-32 rounded-2xl border border-zinc-200 bg-white" />
            <div className="h-12 w-full rounded-xl bg-zinc-200" />
          </div>
        </div>
      </div>
    </div>
  );
}
