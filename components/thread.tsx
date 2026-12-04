"use client";

import { FormError, AreaField } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { addComment, deleteComment } from "@/lib/actions";
import type { ActionState } from "@/lib/types";
import { useActionState } from "react";

export function CommentForm({ eventId }: { eventId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addComment, null);
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <FormError message={state?.error} />
      <AreaField name="body" placeholder="A note for the people on this plan" required maxLength={1000} />
      <Button type="submit" disabled={pending} variant="secondary" className="h-9 w-fit">
        {pending ? "Posting…" : "Add a note"}
      </Button>
    </form>
  );
}

export function DeleteNote({ commentId, eventId }: { commentId: string; eventId: string }) {
  return (
    <form action={deleteComment}>
      <input type="hidden" name="id" value={commentId} />
      <input type="hidden" name="eventId" value={eventId} />
      <button type="submit" className="text-xs text-muted-foreground hover:text-foreground">
        Delete
      </button>
    </form>
  );
}
