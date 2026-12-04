"use client";

import { Field, FormError, TextField } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { signInAction, signInDemo, signUpAction } from "@/lib/actions";
import { DEMO_PASSWORD, DEMO_PEOPLE } from "@/lib/demo";
import type { ActionState } from "@/lib/types";
import { useActionState } from "react";

export function SignInForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(signInAction, null);
  return (
    <div className="grid gap-6">
      <form action={action} className="grid gap-4">
        <FormError message={state?.error} />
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
    </div>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(signUpAction, null);
  return (
    <form action={action} className="grid gap-4">
      <FormError message={state?.error} />
      <Field label="Name">
        <TextField name="name" autoComplete="name" required minLength={2} placeholder="What friends call you" />
      </Field>
      <Field label="Email">
        <TextField name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" hint="At least 8 characters.">
        <TextField name="password" type="password" autoComplete="new-password" required minLength={8} />
      </Field>
      <Button type="submit" disabled={pending} className="h-10">
        {pending ? "Creating…" : "Create your calendar"}
      </Button>
    </form>
  );
}
