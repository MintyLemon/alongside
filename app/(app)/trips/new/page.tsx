import { TripForm } from "@/components/plan-forms";
import { circleChoices } from "@/lib/circles";
import { listGroups } from "@/lib/data";
import { requireUser } from "@/lib/session";

export const metadata = { title: "New trip" };
export const instant = false;

export default async function NewTripPage() {
  const user = await requireUser();
  const groups = await listGroups(user.id);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-5xl leading-none">A trip with a window.</h1>
      <p className="mt-3 max-w-lg text-muted-foreground">
        You don&apos;t need flights. Post the stretch of the year you&apos;re hoping for and see who can do it.
      </p>
      <div className="mt-8">
        <TripForm circles={circleChoices(groups)} />
      </div>
    </div>
  );
}
