import {
  ConnectGoogleButton,
  DisconnectForm,
  FinishGoogleLink,
  GoogleCalendarPicker,
  IcsFeedForm,
} from "@/components/calendar-connect";
import { CopyButton } from "@/components/copy-button";
import { ProfileForm } from "@/components/extra-forms";
import { Button } from "@/components/ui/button";
import { disconnectGoogleCalendar, disconnectIcsFeed } from "@/lib/calendar/actions";
import { calendarSettings } from "@/lib/calendar/sync";
import { regenerateFeed, signOut } from "@/lib/actions";
import { formatWall } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { googleSignInMessage, isGoogleAuthConfigured } from "@/lib/google";
import { user } from "@/lib/schema";
import { requireUser } from "@/lib/session";
import { generateIcsToken } from "@/lib/tokens";
import { eq } from "drizzle-orm";
import Link from "next/link";

export const metadata = { title: "Settings" };
export const instant = false;

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const current = await requireUser();
  const search = await searchParams;
  let token = current.icsToken;
  if (!token) {
    token = generateIcsToken();
    await getDb().update(user).set({ icsToken: token }).where(eq(user.id, current.id));
  }
  const [place] = await getDb()
    .select({ cityPlaceId: user.cityPlaceId })
    .from(user)
    .where(eq(user.id, current.id))
    .limit(1);
  const origin = process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:43123";
  const feed = `${origin}/api/cal/${token}`;
  const finishingGoogle = search.calendar === "google";
  const linkError = googleSignInMessage(typeof search.error === "string" ? search.error : null);
  const connected = finishingGoogle ? null : await calendarSettings(current.id);
  const googleReady = isGoogleAuthConfigured();

  return (
    <div className="mx-auto grid max-w-xl gap-8">
      <header>
        <h1 className="font-display text-5xl leading-none">Settings</h1>
        <p className="mt-3 text-muted-foreground">Your name, the calendars you connect, and the private link that puts these plans on your phone.</p>
      </header>
      <section className="rounded-3xl border border-border bg-card p-4">
        <h2 className="font-display text-3xl">Profile</h2>
        <div className="mt-4">
          <ProfileForm name={current.name} city={current.city ?? ""} cityPlaceId={place?.cityPlaceId ?? null} />
        </div>
      </section>
      <section className="grid gap-4 rounded-3xl border border-border bg-card p-4">
        <div>
          <h2 className="font-display text-3xl">Connect your calendar</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Alongside reads busy time for the next six months so your friends can see when you&apos;re free. They never
            see event names. Nothing is shared as a plan unless you do that yourself.
          </p>
        </div>
        {linkError ? <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{linkError}</p> : null}
        {finishingGoogle ? <FinishGoogleLink /> : null}
        {connected?.google ? (
          <div className="grid gap-3 rounded-2xl bg-background px-3 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-medium">Google Calendar</h3>
              <p className="text-xs text-muted-foreground">{syncedLabel(connected.google.syncedAt)}</p>
            </div>
            {connected.google.status === "needs_reconnect" ? (
              <div className="grid gap-2">
                <p className="text-sm text-destructive">{connected.google.syncError || "Reconnect Google Calendar."}</p>
                {googleReady ? <ConnectGoogleButton label="Reconnect" /> : null}
              </div>
            ) : (
              <>
                {connected.google.syncError ? <p className="text-sm text-destructive">{connected.google.syncError}</p> : null}
                {connected.calendars.length > 0 ? (
                  <GoogleCalendarPicker
                    key={connected.calendars.map((calendar) => `${calendar.calendarId}:${calendar.selected}`).join("|")}
                    calendars={connected.calendars}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">Primary calendar. It counts as busy.</p>
                )}
              </>
            )}
            <DisconnectForm
              action={disconnectGoogleCalendar}
              label="Disconnect Google Calendar"
              message="Disconnect Google Calendar? Cached busy time is deleted. A plan you already shared stays."
            />
          </div>
        ) : finishingGoogle ? null : googleReady ? (
          <ConnectGoogleButton label="Connect Google Calendar" />
        ) : (
          <p className="text-sm text-muted-foreground">Google Calendar connects when Google sign-in is configured.</p>
        )}
        {connected?.ics ? (
          <div className="grid gap-3 rounded-2xl bg-background px-3 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-medium">Calendar link</h3>
              <p className="text-xs text-muted-foreground">{syncedLabel(connected.ics.syncedAt)}</p>
            </div>
            <p className="text-sm text-muted-foreground">
              Subscribed to {connected.ics.feedHost || "a calendar link"}. The address itself stays on the server.
            </p>
            {connected.ics.syncError ? <p className="text-sm text-destructive">{connected.ics.syncError}</p> : null}
            <IcsFeedForm />
            <DisconnectForm
              action={disconnectIcsFeed}
              label="Remove calendar link"
              message="Remove this calendar link and its cached busy time?"
            />
          </div>
        ) : (
          <IcsFeedForm />
        )}
        <p className="text-sm">
          <Link href="/calendar/from" className="text-primary">
            From your calendar
          </Link>
          <span className="text-muted-foreground"> — pick an event and share it as a plan.</span>
        </p>
      </section>
      <section className="grid gap-3 rounded-3xl border border-border bg-card p-4">
        <h2 className="font-display text-3xl">Calendar feed</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Subscribe in Apple Calendar or Google Calendar with this secret link. It includes plans you can see, plus
          trip windows as all-day events. Anyone with the link can read that calendar, so treat it like a password.
        </p>
        <p className="break-all rounded-2xl bg-background px-3 py-2 font-mono text-xs">{feed}</p>
        <div className="flex flex-wrap gap-2">
          <CopyButton value={feed} />
          <form action={regenerateFeed}>
            <Button type="submit" variant="outline" className="h-10 bg-card">
              Make a new link
            </Button>
          </form>
        </div>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Apple Calendar: File → New Calendar Subscription, then paste the link.</li>
          <li>Google Calendar: Other calendars → From URL, then paste the link.</li>
        </ol>
      </section>
      <form action={signOut}>
        <Button type="submit" variant="outline" className="h-10">
          Sign out
        </Button>
      </form>
    </div>
  );
}

function syncedLabel(when: Date | null) {
  if (!when) return "Not synced yet";
  return `Synced ${formatWall(when, "MMM d, h:mm a")}`;
}
