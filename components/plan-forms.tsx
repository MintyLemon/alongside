"use client";

import { AreaField, Field, FormError, TextField } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { createEvent, createTrip, updateEvent, updateTrip } from "@/lib/actions";
import type { ActionState } from "@/lib/types";
import { useActionState } from "react";

type Circle = { id: string; name: string; members: string };

function CirclePicker({ circles, selected }: { circles: Circle[]; selected: string[] }) {
  if (circles.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        You don&apos;t have a circle yet. This will be visible to all your friends. Make one from Friends if you want
        a smaller group.
      </p>
    );
  }
  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm font-medium">Who can see it</legend>
      <p className="text-xs text-muted-foreground">
        Leave these unchecked and every friend can see it. Check a circle to keep a fringe friend out.
      </p>
      {circles.map((circle) => (
        <label key={circle.id} className="flex items-start gap-2 rounded-2xl border border-border bg-card px-3 py-2 text-sm">
          <input
            type="checkbox"
            name="groupIds"
            value={circle.id}
            defaultChecked={selected.includes(circle.id)}
            className="mt-1"
          />
          <span>
            <span className="font-medium">{circle.name}</span>
            <span className="block text-xs text-muted-foreground">{circle.members || "No one in it yet"}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function EventForm({
  circles,
  event,
  draft,
}: {
  circles: Circle[];
  event?: {
    id: string;
    title: string;
    location: string;
    description: string;
    joinNote: string;
    startsAt: string;
    endsAt: string;
    rsvpDeadline: string;
    groupIds: string[];
  };
  draft?: {
    title: string;
    location: string;
    startsAt: string;
    endsAt: string;
    source: string;
  };
}) {
  const action = event ? updateEvent : createEvent;
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, null);
  const title = event?.title ?? draft?.title;
  const location = event?.location ?? draft?.location;
  const startsAt = event?.startsAt ?? draft?.startsAt;
  const endsAt = event?.endsAt ?? draft?.endsAt;
  return (
    <form action={formAction} className="grid max-w-xl gap-4">
      {event ? <input type="hidden" name="id" value={event.id} /> : null}
      {!event && draft?.source ? <input type="hidden" name="calendarSourceKey" value={draft.source} /> : null}
      <FormError message={state?.error} />
      {draft?.source ? (
        <p className="rounded-2xl bg-accent px-3 py-2 text-sm">
          Started from your calendar. It isn&apos;t shared until you save, and you still choose who can see it.
        </p>
      ) : null}
      <Field label="What is it">
        <TextField name="title" required defaultValue={title} placeholder="Nets vs Raptors" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts" hint="Eastern time">
          <TextField name="startsAt" type="datetime-local" required defaultValue={startsAt} />
        </Field>
        <Field label="Ends">
          <TextField name="endsAt" type="datetime-local" required defaultValue={endsAt} />
        </Field>
      </div>
      <Field label="Where">
        <TextField name="location" defaultValue={location} placeholder="Barclays Center" />
      </Field>
      <Field label="Come join me" hint="The note your friends actually read. Deadlines for tickets belong here.">
        <AreaField
          name="joinNote"
          defaultValue={event?.joinNote}
          placeholder="Come join me. If we buy by Friday we can sit together."
        />
      </Field>
      <Field label="Buy-by date" hint="Optional. Shows up as a deadline on the plan.">
        <TextField name="rsvpDeadline" type="date" defaultValue={event?.rsvpDeadline} />
      </Field>
      <Field label="Details">
        <AreaField name="description" defaultValue={event?.description} placeholder="Anything else they should know." />
      </Field>
      <CirclePicker circles={circles} selected={event?.groupIds ?? []} />
      <Button type="submit" disabled={pending} className="h-10 w-fit px-4">
        {pending ? "Saving…" : event ? "Save plan" : "Put it on the calendar"}
      </Button>
    </form>
  );
}

export function TripForm({
  circles,
  trip,
}: {
  circles: Circle[];
  trip?: {
    id: string;
    title: string;
    destination: string;
    description: string;
    windowStart: string;
    windowEnd: string;
    groupIds: string[];
  };
}) {
  const action = trip ? updateTrip : createTrip;
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, null);
  return (
    <form action={formAction} className="grid max-w-xl gap-4">
      {trip ? <input type="hidden" name="id" value={trip.id} /> : null}
      <FormError message={state?.error} />
      <Field label="The trip">
        <TextField name="title" required defaultValue={trip?.title} placeholder="Japan, sometime next summer" />
      </Field>
      <Field label="Where, roughly">
        <TextField name="destination" defaultValue={trip?.destination} placeholder="Japan" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Window starts">
          <TextField name="windowStart" type="date" required defaultValue={trip?.windowStart} />
        </Field>
        <Field label="Window ends">
          <TextField name="windowEnd" type="date" required defaultValue={trip?.windowEnd} />
        </Field>
      </div>
      <Field label="What you're actually proposing">
        <AreaField
          name="description"
          defaultValue={trip?.description}
          placeholder="Two weeks, not nailed down. Trying to see who is actually free."
        />
      </Field>
      <CirclePicker circles={circles} selected={trip?.groupIds ?? []} />
      <Button type="submit" disabled={pending} className="h-10 w-fit px-4">
        {pending ? "Saving…" : trip ? "Save trip" : "Post the trip"}
      </Button>
    </form>
  );
}
