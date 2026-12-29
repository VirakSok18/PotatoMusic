export default function HomeLoading() {
  return (
    <div className="w-full animate-pulse px-5 pb-16 pt-3 sm:px-8">
      <div className="space-y-12">
        {/* Top Command Header + Bento Skeleton */}
        <section>
          <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="h-8 w-40 rounded-lg bg-white/[0.08]" />
              <div className="mt-2 h-3.5 w-52 rounded bg-white/[0.05]" />
            </div>
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-72 rounded-full bg-white/[0.05]" />
              <div className="h-9 w-28 rounded-full bg-white/[0.06]" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            <div className="min-h-[180px] rounded-2xl bg-white/[0.06] lg:col-span-4" />
            <div className="grid grid-cols-2 gap-3.5 lg:col-span-8 xl:grid-cols-3 xl:grid-rows-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="min-h-[83px] rounded-2xl bg-white/[0.05]"
                />
              ))}
            </div>
          </div>
        </section>

        {/* Horizontal Carousel Skeleton (Recently Played / Top Mixes) */}
        <section>
          <div className="mb-4 flex items-end justify-between">
            <div>
              <div className="h-7 w-40 rounded-lg bg-white/[0.08]" />
              <div className="mt-2 h-3.5 w-48 rounded bg-white/[0.05]" />
            </div>
            <div className="flex gap-2">
              <div className="h-8 w-8 rounded-full bg-white/[0.06]" />
              <div className="h-8 w-8 rounded-full bg-white/[0.06]" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i}>
                <div className="mb-3 aspect-square w-full rounded-xl bg-white/[0.06]" />
                <div className="h-3.5 w-3/4 rounded bg-white/[0.08]" />
                <div className="mt-2 h-3 w-1/2 rounded bg-white/[0.05]" />
              </div>
            ))}
          </div>
        </section>

        {/* Borderless Shelf Skeleton */}
        <section>
          <div className="mb-5 flex items-end justify-between">
            <div>
              <div className="h-7 w-32 rounded-lg bg-white/[0.08]" />
              <div className="mt-2 h-3.5 w-44 rounded bg-white/[0.05]" />
            </div>
            <div className="h-8 w-24 rounded-full bg-white/[0.06]" />
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i}>
                <div className="mb-3 aspect-square w-full rounded-xl bg-white/[0.06]" />
                <div className="h-3.5 w-3/4 rounded bg-white/[0.08]" />
                <div className="mt-2 h-3 w-1/2 rounded bg-white/[0.05]" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
