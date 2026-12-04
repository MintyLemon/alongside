"use client";

import { CityPicker } from "@/components/city-picker";
import { Field, FormError, TextField } from "@/components/fields";
import { InviteLinkPanel } from "@/components/invite-link";
import { Button } from "@/components/ui/button";
import { createGroup, markRange, renameGroup, sendFriendRequest, updateProfile } from "@/lib/actions";
import type { ActionState } from "@/lib/types";
import { useActionState } from "react";

export function MarkRangeForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(markRange, null);
  return (
    <form action={action} className="grid gap-3 rounded-3xl border border-border bg-card p-4">
      <h2 className="font-display text-2xl">Mark a stretch</h2>
      <FormError message={state?.error} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="From">
          <TextField name="start" type="date" required />
        </Field>
        <Field label="To">
          <TextField name="end" type="date" required />
        </Field>
      </div>
      <Field label="This stretch is">
        <select name="status" className="h-10 rounded-lg border border-input bg-card px-3 text-sm" defaultValue="busy">
          <option value="busy">Booked</option>
          <option value="free">Free</option>
        </select>
      </Field>
      <Field label="Note" hint="Optional. Wedding, family week, already out of town.">
        <TextField name="note" placeholder="Family week" />
      </Field>
      <Button type="submit" disabled={pending} className="h-10 w-fit px-4">
        {pending ? "Saving…" : "Save stretch"}
      </Button>
    </form>
  );
}

export function RenameCircleForm({ id, name }: { id: string; name: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(renameGroup, null);
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="id" value={id} />
      <FormError message={state?.error} />
      <TextField name="name" defaultValue={name} aria-label="Circle name" />
      <Button type="submit" disabled={pending} variant="secondary" className="h-9">
        {pending ? "Saving…" : "Rename"}
      </Button>
    </form>
  );
}

export function FriendRequestForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(sendFriendRequest, null);
  return (
    <form action={action} className="grid gap-3">
      <FormError message={state?.error} />
      {state?.inviteUrl ? (
        <InviteLinkPanel
          url={state.inviteUrl}
          message="Send this to them. When they join, you'll be connected."
        />
      ) : null}
      <Field
        label="Their email"
        hint="If they already have an account, you both have to say yes. If they don't, you'll get a link to send them."
      >
        <TextField name="email" type="email" required placeholder="friend@email.com" />
      </Field>
      <Button type="submit" disabled={pending} className="h-10 w-fit px-4">
        {pending ? "Sending…" : "Send request"}
      </Button>
    </form>
  );
}

export function NewCircleForm({ friends }: { friends: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createGroup, null);
  return (
    <form action={action} className="grid gap-3 rounded-3xl border border-border bg-card p-4">
      <h2 className="font-display text-2xl">New circle</h2>
      <FormError message={state?.error} />
      <Field label="Name">
        <TextField name="name" required placeholder="Close friends" />
      </Field>
      {friends.length === 0 ? (
        <p className="text-sm text-muted-foreground">Add a friend before you fill a circle.</p>
      ) : (
        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium">Who&apos;s in it</legend>
          {friends.map((friend) => (
            <label key={friend.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="memberIds" value={friend.id} />
              {friend.name}
            </label>
          ))}
        </fieldset>
      )}
      <Button type="submit" disabled={pending} className="h-10 w-fit px-4">
        {pending ? "Creating…" : "Create circle"}
      </Button>
    </form>
  );
}

export function ProfileForm({
  name,
  city,
  cityPlaceId,
}: {
  name: string;
  city: string;
  cityPlaceId: string | null;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateProfile, null);
  return (
    <form action={action} className="grid gap-3">
      <FormError message={state?.error} />
      <Field label="Name">
        <TextField name="name" required defaultValue={name} />
      </Field>
      <CityPicker initialLabel={city} initialPlaceId={cityPlaceId} />
      <Button type="submit" disabled={pending} className="h-10 w-fit px-4">
        {pending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
