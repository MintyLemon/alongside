import { CopyButton } from "@/components/copy-button";
import { ProfileForm } from "@/components/extra-forms";
import { Button } from "@/components/ui/button";
import { regenerateFeed, signOut } from "@/lib/actions";
import { getDb } from "@/lib/db";
import { user } from "@/lib/schema";
import { requireUser } from "@/lib/session";
import { generateIcsToken } from "@/lib/tokens";
import { eq } from "drizzle-orm";

export const metadata = { title: "Settings" };
export const instant = false;

export default async function SettingsPage() {
  const current = await requireUser();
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

  return (
    <div className="mx-auto grid max-w-xl gap-8">
      <header>
        <h1 className="font-display text-5xl leading-none">Settings</h1>
        <p className="mt-3 text-muted-foreground">Your name, and the private link that puts these plans on your phone.</p>
      </header>
      <section className="rounded-3xl border border-border bg-card p-4">
        <h2 className="font-display text-3xl">Profile</h2>
        <div className="mt-4">
          <ProfileForm name={current.name} city={current.city ?? ""} cityPlaceId={place?.cityPlaceId ?? null} />
        </div>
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
