import { AppNav } from "@/components/app-nav";
import { PageFallback } from "@/components/page-fallback";
import { Wordmark } from "@/components/wordmark";
import { requireUser } from "@/lib/session";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

async function SignedInNav({ variant }: { variant: "side" | "bottom" }) {
  const user = await requireUser();
  return <AppNav variant={variant} name={user.name} city={user.city} />;
}

function SideFallback() {
  return <div className="h-40 animate-pulse rounded-2xl bg-paper-deep" />;
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <div className="mx-auto flex min-h-dvh w-full max-w-6xl">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-border/80 px-3 py-6 md:block">
          <Suspense fallback={<SideFallback />}>
            <SignedInNav variant="side" />
          </Suspense>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-border/80 px-4 py-3 md:hidden">
            <Link href="/home">
              <Wordmark />
            </Link>
            <div className="flex items-center gap-3">
              <Link href="/settings" className="text-sm text-muted-foreground">
                Settings
              </Link>
              <Link href="/events/new" className="rounded-full bg-foreground px-3 py-1.5 text-sm text-background">
                New
              </Link>
            </div>
          </header>
          <main className="flex-1 px-4 py-6 pb-28 md:px-8 md:py-8 md:pb-12">
            <Suspense fallback={<PageFallback />}>{children}</Suspense>
          </main>
        </div>
      </div>
      <Suspense fallback={null}>
        <SignedInNav variant="bottom" />
      </Suspense>
    </div>
  );
}
