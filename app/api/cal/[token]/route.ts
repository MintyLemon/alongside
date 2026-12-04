import { userByIcsToken, listVisibleEvents, listVisibleTrips } from "@/lib/data";
import { addDays } from "@/lib/dates";
import { buildCalendar, type CalendarEvent } from "@/lib/ics";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const owner = await userByIcsToken(token);
  if (!owner) {
    return new Response("Calendar not found", { status: 404 });
  }
  const [plans, windows] = await Promise.all([
    listVisibleEvents(owner.id),
    listVisibleTrips(owner.id),
  ]);
  const events: CalendarEvent[] = [
    ...plans.map((plan) => ({
      id: plan.id,
      title: plan.title,
      location: plan.location,
      startsAt: new Date(plan.startsAt),
      endsAt: new Date(plan.endsAt),
      description: [
        plan.hostId === owner.id ? "You're hosting" : `Hosted by ${plan.hostName}`,
        plan.joinNote,
        plan.description,
        plan.rsvpDeadline ? `Come join me by ${plan.rsvpDeadline}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
    })),
    ...windows.map((trip) => ({
      id: `trip-${trip.id}`,
      title: `Trip window: ${trip.title}`,
      location: trip.destination,
      startsAt: new Date(`${trip.windowStart}T12:00:00Z`),
      endsAt: new Date(`${trip.windowEnd}T12:00:00Z`),
      allDay: true,
      allDayStart: trip.windowStart,
      allDayEndExclusive: addDays(trip.windowEnd, 1),
      description: [
        trip.hostId === owner.id ? "You posted this window" : `Posted by ${trip.hostName}`,
        "Rough dates, not a booked itinerary.",
        trip.description,
      ]
        .filter(Boolean)
        .join("\n"),
    })),
  ];
  const body = buildCalendar(`Alongside · ${owner.name}`, events);
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="alongside.ics"',
      "Cache-Control": "private, max-age=300",
    },
  });
}
