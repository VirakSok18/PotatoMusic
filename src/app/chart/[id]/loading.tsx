export default function ChartLoading() {
  return (
    <div className="w-full animate-pulse px-5 pb-32 pt-5 sm:px-8 lg:px-10 sm:pt-7">
      {/* Header Skeleton */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-3 h-3.5 w-14 rounded bg-white/[0.06]" />
          <div className="flex items-baseline gap-3">
            <div className="h-9 w-44 rounded-lg bg-white/[0.08]" />
            <div className="h-4 w-16 rounded bg-white/[0.05]" />
          </div>
          <div className="mt-2 h-4 w-60 rounded bg-white/[0.05]" />
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-24 rounded-full bg-white/[0.08]" />
          <div className="h-9 w-9 rounded-full bg-white/[0.06]" />
        </div>
      </div>

      {/* 5-Column Vinyl Grid Skeleton (10 cards = 2 rows) */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="relative space-y-3">
            <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-white/[0.06]">
              <div className="absolute left-2 top-2 h-5 w-7 rounded-md bg-white/[0.08]" />
            </div>
            <div className="h-3.5 w-3/4 rounded bg-white/[0.08]" />
            <div className="h-3 w-1/2 rounded bg-white/[0.05]" />
          </div>
        ))}
      </div>
    </div>
  );
}
