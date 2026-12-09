/** Prerendered shell shown while request-time catalogue data streams in. */
export function CatalogSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      <div className="h-[73px] border-y border-hairline" />
      <ul className="mt-12 grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => `skeleton-${index}`).map((key) => (
          <li key={key}>
            <div className="aspect-[4/5] bg-cream" />
            <div className="mt-4 h-3 w-16 bg-cream" />
            <div className="mt-2 h-4 w-3/4 bg-cream" />
            <div className="mt-2 h-4 w-20 bg-cream" />
          </li>
        ))}
      </ul>
    </div>
  );
}
