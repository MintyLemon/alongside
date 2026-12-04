import { SignInForm } from "@/components/auth-forms";
import { Wordmark } from "@/components/wordmark";
import { isDemoMode } from "@/lib/demo-mode";
import { googleSignInMessage, isGoogleAuthConfigured } from "@/lib/google";
import { inviteTokenFromQuery } from "@/lib/invite";
import { getCurrentUser } from "@/lib/session";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

export const metadata = { title: "Sign in" };

async function Gate({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] | undefined; invite?: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const googleError = googleSignInMessage(typeof params.error === "string" ? params.error : null);
  const inviteToken = inviteTokenFromQuery(params.invite);
  const user = await getCurrentUser();
  if (user) redirect("/home");
  const demoEnabled = isDemoMode();
  return (
    <div className="mx-auto grid min-h-dvh max-w-5xl items-center gap-10 px-5 py-10 lg:grid-cols-2">
      <div>
        <Link href="/">
          <Wordmark />
        </Link>
        <h1 className="mt-8 font-display text-5xl leading-none">Welcome back.</h1>
        <p className="mt-4 max-w-md text-muted-foreground">
          Sign in to the calendar your friends can actually see.
          {demoEnabled
            ? " The demo is already full of a Nets game, a concert, and a summer trip that still needs a weekend."
            : ""}
        </p>
      </div>
      <div className="rounded-[2rem] border border-border bg-card p-6">
        <SignInForm
          googleEnabled={isGoogleAuthConfigured()}
          demoEnabled={demoEnabled}
          googleError={googleError}
          inviteToken={inviteToken}
        />
        <p className="mt-4 text-sm text-muted-foreground">
          New here?{" "}
          <Link href={inviteToken ? `/sign-up?invite=${inviteToken}` : "/sign-up"} className="font-medium text-foreground">
            Create a calendar
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] | undefined; invite?: string | string[] | undefined }>;
}) {
  return (
    <Suspense>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}
