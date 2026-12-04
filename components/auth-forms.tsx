"use client";

import { Field, FormError, TextField } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { signInAction, signInDemo, signUpAction } from "@/lib/actions";
import { authClient } from "@/lib/auth-client";
import { DEMO_PASSWORD, DEMO_PEOPLE } from "@/lib/demo";
import type { ActionState } from "@/lib/types";
import { useActionState, useState } from "react";

export function SignInForm({
  googleEnabled,
  demoEnabled,
  googleError,
  inviteToken,
}: {
  googleEnabled: boolean;
  demoEnabled: boolean;
  googleError?: string | null;
  inviteToken?: string | null;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(signInAction, null);
  const callbackURL = inviteToken ? `/invite/${inviteToken}/finish` : "/welcome";
  const errorCallbackURL = inviteToken ? `/sign-in?invite=${inviteToken}` : "/sign-in";
  return (
    <div className="grid gap-6">
      {googleEnabled ? (
        <div className="grid gap-4">
          <GoogleContinue
            callbackURL={callbackURL}
            errorCallbackURL={errorCallbackURL}
            initialError={googleError}
          />
          <OrRule />
        </div>
      ) : null}
      <form action={action} className="grid gap-4">
        <FormError message={state?.error} />
        {inviteToken ? <input type="hidden" name="invite" value={inviteToken} /> : null}
        <Field label="Email">
          <TextField name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label="Password">
          <TextField name="password" type="password" autoComplete="current-password" required minLength={8} />
        </Field>
        <Button type="submit" disabled={pending} className="h-10">
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      {demoEnabled ? (
        <div className="grid gap-2">
          <p className="text-sm font-medium">Or step into the demo</p>
          <p className="text-xs text-muted-foreground">Same password for everyone: {DEMO_PASSWORD}</p>
          <div className="grid gap-2">
            {DEMO_PEOPLE.map((person) => (
              <form key={person.email} action={signInDemo}>
                <input type="hidden" name="email" value={person.email} />
                <button
                  type="submit"
                  className="flex w-full items-center justify-between rounded-2xl border border-border bg-card px-3 py-2 text-left hover:bg-paper-deep"
                >
                  <span>
                    <span className="block text-sm font-medium">{person.name}</span>
                    <span className="block text-xs text-muted-foreground">{person.note}</span>
                  </span>
                  <span className="text-xs text-primary">Enter</span>
                </button>
              </form>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function SignUpForm({
  googleEnabled,
  googleError,
  inviteToken,
  prefillEmail,
}: {
  googleEnabled: boolean;
  googleError?: string | null;
  inviteToken?: string | null;
  prefillEmail?: string | null;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(signUpAction, null);
  const callbackURL = inviteToken ? `/invite/${inviteToken}/finish` : "/welcome";
  const errorCallbackURL = inviteToken ? `/invite/${inviteToken}` : "/sign-up";
  return (
    <div className="grid gap-4">
      {googleEnabled ? (
        <>
          <GoogleContinue
            callbackURL={callbackURL}
            errorCallbackURL={errorCallbackURL}
            initialError={googleError}
          />
          <OrRule />
        </>
      ) : null}
      <form action={action} className="grid gap-4">
        <FormError message={state?.error} />
        {inviteToken ? <input type="hidden" name="invite" value={inviteToken} /> : null}
        <Field label="Name">
          <TextField name="name" autoComplete="name" required minLength={2} placeholder="What friends call you" />
        </Field>
        <Field label="Email">
          <TextField name="email" type="email" autoComplete="email" required defaultValue={prefillEmail ?? undefined} />
        </Field>
        <Field label="Password" hint="At least 8 characters.">
          <TextField name="password" type="password" autoComplete="new-password" required minLength={8} />
        </Field>
        <Button type="submit" disabled={pending} className="h-10">
          {pending ? "Creating…" : "Create your calendar"}
        </Button>
      </form>
    </div>
  );
}

function GoogleContinue({
  errorCallbackURL,
  callbackURL = "/home",
  initialError,
}: {
  errorCallbackURL: string;
  callbackURL?: string;
  initialError?: string | null;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  return (
    <div className="grid gap-3">
      <FormError message={error} />
      <Button
        type="button"
        variant="outline"
        className="h-10 w-full bg-card"
        disabled={pending}
        onClick={() => {
          setPending(true);
          setError(null);
          void authClient
            .signIn.social({
              provider: "google",
              callbackURL,
              newUserCallbackURL: callbackURL,
              errorCallbackURL,
            })
            .then((result) => {
              if (result.error) {
                setPending(false);
                setError(result.error.message || "Google sign-in didn't start. Try again.");
              }
            })
            .catch(() => {
              setPending(false);
              setError("Google sign-in didn't start. Try again.");
            });
        }}
      >
        <GoogleMark />
        {pending ? "Continuing…" : "Continue with Google"}
      </Button>
    </div>
  );
}

function OrRule() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      or
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
      />
    </svg>
  );
}
