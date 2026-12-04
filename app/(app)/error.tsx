"use client";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-16">
      <h1 className="font-display text-4xl">Something went sideways.</h1>
      <p className="mt-3 text-muted-foreground">The calendar didn&apos;t load. Try it once more.</p>
      <button type="button" onClick={reset} className="mt-6 rounded-full bg-foreground px-4 py-2 text-sm text-background">
        Try again
      </button>
    </div>
  );
}
