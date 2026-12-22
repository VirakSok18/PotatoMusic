export default function ArtistLoading() {
  return (
    <div className="w-full animate-pulse px-5 pb-20 pt-4 sm:px-8">
      {/* Full-Bleed Portrait Hero Skeleton */}
      <div className="h-[340px] w-full rounded-3xl bg-white/[0.06] sm:h-[420px] lg:h-[460px]" />

      {/* 2-Column Popular Tracks Skeleton */}
      <div className="mt-10">
        <div className="mb-4 h-7 w-40 rounded-lg bg-white/[0.08]" />
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-2 lg:gap-x-6">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center gap-3.5 rounded-2xl px-3 py-2.5"
            >
              <div className="h-4 w-5 rounded bg-white/[0.05]" />
              <div className="h-12 w-12 shrink-0 rounded-xl bg-white/[0.07]" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-40 rounded bg-white/[0.08]" />
                <div className="h-3 w-24 rounded bg-white/[0.05]" />
              </div>
              <div className="h-3 w-9 rounded bg-white/[0.05]" />
            </div>
          ))}
        </div>
      </div>

      {/* Releases Row Skeleton */}
      <div className="mt-12">
        <div className="mb-4 h-7 w-44 rounded-lg bg-white/[0.08]" />
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i}>
              <div className="mb-2.5 aspect-square w-full rounded-xl bg-white/[0.06]" />
              <div className="h-3.5 w-3/4 rounded bg-white/[0.08]" />
              <div className="mt-1.5 h-3 w-1/3 rounded bg-white/[0.05]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
