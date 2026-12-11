export function PlaceCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xs dark:border-stone-800 dark:bg-stone-900"
    >
      <div className="aspect-[4/3] animate-pulse bg-stone-200 dark:bg-stone-800" />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="h-5 w-3/4 animate-pulse rounded-md bg-stone-200 dark:bg-stone-800" />
          <div className="h-4 w-9 animate-pulse rounded-md bg-stone-200 dark:bg-stone-800" />
        </div>
        <div className="mt-3 space-y-2">
          <div className="h-3.5 w-2/3 animate-pulse rounded-md bg-stone-200 dark:bg-stone-800" />
          <div className="h-3.5 w-1/2 animate-pulse rounded-md bg-stone-200 dark:bg-stone-800" />
        </div>
        <div className="mt-auto flex gap-1.5 pt-4">
          <div className="h-5 w-14 animate-pulse rounded-md bg-stone-100 dark:bg-stone-800/80" />
          <div className="h-5 w-16 animate-pulse rounded-md bg-stone-100 dark:bg-stone-800/80" />
        </div>
      </div>
    </div>
  );
}
