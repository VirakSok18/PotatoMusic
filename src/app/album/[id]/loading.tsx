export default function AlbumLoading() {
  return (
    <div className="w-full animate-pulse px-5 pb-20 pt-4 sm:px-8">
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[310px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
        {/* Left Sticky Sleeve Skeleton */}
        <aside>
          <div className="mb-5 h-7 w-16 rounded-full bg-white/[0.06]" />
          <div className="mb-6 aspect-square w-[78%] max-w-[260px] rounded-3xl bg-white/[0.07]" />
          <div className="h-3 w-24 rounded bg-white/[0.06]" />
          <div className="mt-2 h-8 w-56 rounded-lg bg-white/[0.09]" />
          <div className="mt-2 h-4 w-36 rounded bg-white/[0.06]" />
          <div className="mt-6 flex gap-2.5">
            <div className="h-11 flex-1 rounded-full bg-white/[0.08]" />
            <div className="h-11 w-28 rounded-full bg-white/[0.06]" />
          </div>
        </aside>

        {/* Right Floating Tracklist Skeleton */}
        <section className="space-y-2">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center gap-3.5 rounded-2xl px-3.5 py-2.5"
            >
              <div className="h-6 w-6 rounded bg-white/[0.05]" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-48 rounded bg-white/[0.08]" />
                <div className="h-3 w-28 rounded bg-white/[0.05]" />
              </div>
              <div className="h-3 w-10 rounded bg-white/[0.05]" />
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
