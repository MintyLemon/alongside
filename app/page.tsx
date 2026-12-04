import { Wordmark } from "@/components/wordmark";
import { Button } from "@/components/ui/button";
import Link from "next/link";

const weekends = [
  { when: "Jun 5–6", state: "Everyone marked free", tone: "text-free" },
  { when: "Jun 12–13", state: "Booked · Kieran", tone: "text-busy" },
  { when: "Jun 19–20", state: "No conflicts", tone: "text-foreground" },
  { when: "Jul 10–11", state: "Everyone marked free", tone: "text-free" },
];

export default function LandingPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 py-6">
      <header className="flex items-center justify-between">
        <Wordmark />
        <div className="flex items-center gap-2">
          <Button variant="ghost" nativeButton={false} render={<Link href="/sign-in" />} className="h-9">
            Sign in
          </Button>
          <Button nativeButton={false} render={<Link href="/sign-up" />} className="h-9 px-3">
            Get started
          </Button>
        </div>
      </header>
      <main className="grid flex-1 items-center gap-12 py-14 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-sm font-medium tracking-wide text-primary uppercase">A private calendar for friends</p>
          <h1 className="mt-3 max-w-xl font-display text-6xl leading-[0.95] tracking-tight sm:text-7xl">
            Come join <span className="italic text-primary">me.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
            Put the game, the concert, or Sunday on your calendar and tag the circle who should see it. They can say
            they&apos;re in, talk on the plan, and subscribe it into Apple or Google Calendar. No group-chat broadcast.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button nativeButton={false} render={<Link href="/sign-up" />} className="h-11 px-5">
              Create your calendar
            </Button>
            <Button variant="outline" nativeButton={false} render={<Link href="/sign-in" />} className="h-11 bg-card px-5">
              Try the demo
            </Button>
          </div>
          <dl className="mt-12 grid gap-6 sm:grid-cols-3">
            <div>
              <dt className="font-display text-xl">Circles, not blasts</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Friends approve each other. Tag a plan to close friends, and a fringe friend never sees it.
              </dd>
            </div>
            <div>
              <dt className="font-display text-xl">Sit together</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
                A come-join-me note and a buy-by date, plus a thread for the people on that plan.
              </dd>
            </div>
            <div>
              <dt className="font-display text-xl">When you&apos;re all free</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Mark what&apos;s already booked. A circle can see the weekends nobody has a conflict.
              </dd>
            </div>
          </dl>
        </div>
        <aside className="rounded-[2rem] border border-border bg-card p-5 shadow-[0_20px_60px_-40px_rgba(80,40,20,0.45)]">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Close friends · Japan</p>
          <h2 className="mt-2 font-display text-3xl">Summer window</h2>
          <p className="mt-1 text-sm text-muted-foreground">Victor, Ziyue, Kieran, and Braden. Two weeks, dates not nailed down.</p>
          <ul className="mt-5 grid gap-2">
            {weekends.map((weekend) => (
              <li key={weekend.when} className="flex items-center justify-between rounded-2xl bg-background px-4 py-3">
                <span className="font-medium">{weekend.when}</span>
                <span className={`text-sm ${weekend.tone}`}>{weekend.state}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            A preview of the free-time view. The demo calendar has the real version, including the weekends that are
            already booked.
          </p>
        </aside>
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-5 text-sm text-muted-foreground">
        <p>Website first. The group chat can rest.</p>
        <p>Times in the demo are Eastern.</p>
      </footer>
    </div>
  );
}
