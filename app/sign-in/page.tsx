import { SignInForm } from "@/components/auth-forms";
import { Wordmark } from "@/components/wordmark";
import { getCurrentUser } from "@/lib/session";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

export const metadata = { title: "Sign in" };

async function Gate() {
  const user = await getCurrentUser();
  if (user) redirect("/home");
  return (
    <div className="mx-auto grid min-h-dvh max-w-5xl items-center gap-10 px-5 py-10 lg:grid-cols-2">
      <div>
        <Link href="/">
          <Wordmark />
        </Link>
        <h1 className="mt-8 font-display text-5xl leading-none">Welcome back.</h1>
        <p className="mt-4 max-w-md text-muted-foreground">
          Sign in to the calendar your friends can actually see. The demo is already full of a Nets game, a concert,
          and a summer trip that still needs a weekend.
        </p>
      </div>
      <div className="rounded-[2rem] border border-border bg-card p-6">
        <SignInForm />
        <p className="mt-4 text-sm text-muted-foreground">
          New here?{" "}
          <Link href="/sign-up" className="font-medium text-foreground">
            Create a calendar
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense>
      <Gate />
    </Suspense>
  );
}
