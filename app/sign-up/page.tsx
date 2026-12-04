import { SignUpForm } from "@/components/auth-forms";
import { Wordmark } from "@/components/wordmark";
import { getCurrentUser } from "@/lib/session";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

export const metadata = { title: "Create a calendar" };

async function Gate() {
  const user = await getCurrentUser();
  if (user) redirect("/home");
  return (
    <div className="mx-auto grid min-h-dvh max-w-5xl items-center gap-10 px-5 py-10 lg:grid-cols-2">
      <div>
        <Link href="/">
          <Wordmark />
        </Link>
        <h1 className="mt-8 font-display text-5xl leading-none">Start with your name.</h1>
        <p className="mt-4 max-w-md text-muted-foreground">
          Friends have to approve each other before anything is shared. Until then, your calendar is just yours.
        </p>
      </div>
      <div className="rounded-[2rem] border border-border bg-card p-6">
        <SignUpForm />
        <p className="mt-4 text-sm text-muted-foreground">
          Already have one?{" "}
          <Link href="/sign-in" className="font-medium text-foreground">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense>
      <Gate />
    </Suspense>
  );
}
