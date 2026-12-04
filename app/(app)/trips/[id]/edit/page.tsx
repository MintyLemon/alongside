import { TripForm } from "@/components/plan-forms";
import { circleChoices } from "@/lib/circles";
import { getVisibleTrip, listGroups } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { notFound } from "next/navigation";

export const metadata = { title: "Edit trip" };
export const instant = false;

export default async function EditTripPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const trip = await getVisibleTrip(user.id, id);
  if (!trip || trip.hostId !== user.id) notFound();
  const groups = await listGroups(user.id);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-5xl leading-none">Edit this trip.</h1>
      <div className="mt-8">
        <TripForm
          circles={circleChoices(groups)}
          trip={{
            id: trip.id,
            title: trip.title,
            destination: trip.destination ?? "",
            description: trip.description ?? "",
            windowStart: trip.windowStart,
            windowEnd: trip.windowEnd,
            groupIds: trip.groupIds,
          }}
        />
      </div>
    </div>
  );
}
