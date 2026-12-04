export function PageFallback() {
  return (
    <div className="grid gap-4" aria-hidden>
      <div className="h-8 w-48 animate-pulse rounded-full bg-paper-deep" />
      <div className="h-28 animate-pulse rounded-3xl bg-card" />
      <div className="h-28 animate-pulse rounded-3xl bg-card" />
      <div className="h-28 animate-pulse rounded-3xl bg-card" />
    </div>
  );
}
