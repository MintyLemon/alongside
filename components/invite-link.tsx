"use client";

import { CopyButton } from "@/components/copy-button";
import { FormError } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { acceptInvite } from "@/lib/actions";
import type { ActionState } from "@/lib/types";
import { useActionState, useSyncExternalStore } from "react";

export function InviteLinkPanel({ url, message }: { url: string; message?: string }) {
  return (
    <div className="grid gap-2">
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
      <p className="break-all rounded-2xl bg-background px-3 py-2 font-mono text-xs">{url}</p>
      <div className="flex flex-wrap gap-2">
        <CopyButton value={url} />
        <ShareButton url={url} text={message ?? "Join me on Alongside"} />
      </div>
    </div>
  );
}

function shareAvailable() {
  return typeof navigator.share === "function";
}

function ShareButton({ url, text }: { url: string; text: string }) {
  const canShare = useSyncExternalStore(
    () => () => {},
    shareAvailable,
    () => false,
  );
  if (!canShare) return null;
  return (
    <Button
      type="button"
      variant="outline"
      className="h-10 bg-card"
      onClick={() => {
        void navigator.share({ title: "Alongside", text, url }).catch(() => {});
      }}
    >
      Share
    </Button>
  );
}

export function AcceptInviteForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(acceptInvite, null);
  return (
    <form action={action} className="grid gap-3">
      <FormError message={state?.error} />
      <input type="hidden" name="token" value={token} />
      <Button type="submit" disabled={pending} className="h-10">
        {pending ? "Connecting…" : "Accept"}
      </Button>
    </form>
  );
}
