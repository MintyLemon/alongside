"use client";

import { FormError } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { connectIcsFeed, finishGoogleLink, updateGoogleCalendars } from "@/lib/calendar/actions";
import { GOOGLE_CALENDAR_SCOPES } from "@/lib/calendar/constants";
import type { ActionState } from "@/lib/types";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";

export function ConnectGoogleButton({ label }: { label: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <div className="grid gap-2">
      <Button
        type="button"
        className="h-10 w-fit px-4"
        disabled={pending}
        onClick={() => {
          setPending(true);
          setError(null);
          void authClient
            .linkSocial({
              provider: "google",
              scopes: [...GOOGLE_CALENDAR_SCOPES],
              callbackURL: "/settings?calendar=google",
              errorCallbackURL: "/settings",
              additionalParams: {
                prompt: "consent",
                access_type: "offline",
              },
            })
            .then((result) => {
              if (result.error) {
                setError(result.error.message || "Google didn't connect.");
                setPending(false);
              }
            })
            .catch(() => {
              setError("Google didn't connect.");
              setPending(false);
            });
        }}
      >
        {pending ? "Opening Google…" : label}
      </Button>
      <FormError message={error} />
    </div>
  );
}

export function FinishGoogleLink() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void finishGoogleLink().then((state) => {
      if (cancelled) return;
      if (state?.error) setError(state.error);
      else router.replace("/settings");
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (error) return <FormError message={error} />;
  return <p className="text-sm text-muted-foreground">Connecting Google Calendar…</p>;
}

export function IcsFeedForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(connectIcsFeed, null);
  return (
    <form action={action} className="grid gap-2">
      <FormError message={state?.error} />
      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">Paste a calendar link (ICS/webcal)</span>
        <input
          name="feedUrl"
          type="url"
          required
          placeholder="https:// or webcal://"
          autoComplete="off"
          spellCheck={false}
          className="h-10 rounded-lg border border-input bg-card px-3 text-sm"
        />
      </label>
      <p className="text-xs text-muted-foreground">
        For Apple, Outlook, or any calendar that can share a secret link. The link stays on the server. Friends still
        only see busy or free.
      </p>
      <Button type="submit" variant="outline" disabled={pending} className="h-10 w-fit bg-card px-4">
        {pending ? "Reading…" : "Use this link"}
      </Button>
    </form>
  );
}

export function GoogleCalendarPicker({
  calendars,
}: {
  calendars: { calendarId: string; summary: string; primary: boolean; selected: boolean }[];
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateGoogleCalendars, null);
  return (
    <form action={action} className="grid gap-2">
      <FormError message={state?.error} />
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">Which calendars count as busy</legend>
        {calendars.map((calendar) => (
          <label key={calendar.calendarId} className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="calendarId" value={calendar.calendarId} defaultChecked={calendar.selected} className="mt-1" />
            <span>
              {calendar.summary}
              {calendar.primary ? <span className="text-muted-foreground"> · Primary</span> : null}
            </span>
          </label>
        ))}
      </fieldset>
      <Button type="submit" variant="outline" disabled={pending} className="h-10 w-fit bg-card px-4">
        {pending ? "Saving…" : "Save calendars"}
      </Button>
    </form>
  );
}

export function DisconnectForm({
  action,
  label,
  message,
}: {
  action: () => Promise<void>;
  label: string;
  message: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      <Button type="submit" variant="outline" className="h-10 bg-card">
        {label}
      </Button>
    </form>
  );
}
