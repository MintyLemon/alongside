import { SignUpForm } from "@/components/auth-forms";
import { AcceptInviteForm } from "@/components/invite-link";
import { Wordmark } from "@/components/wordmark";
import { Button } from "@/components/ui/button";
import { googleSignInMessage, isGoogleAuthConfigured } from "@/lib/google";
import { describeInvite } from "@/lib/invites";
import { getCurrentUser } from "@/lib/session";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata = { title: "You're invited" };
export const instant = false;

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string | string[] | undefined }>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const user = await getCurrentUser();
  const view = await describeInvite(token, user?.id ?? null);
  const googleError = googleSignInMessage(typeof query.error === "string" ? query.error : null);

  if (view.status === "invalid") {
    return (
      <InviteShell
        title="This invite link isn't valid."
        body="Ask your friend for a new one."
      />
    );
  }
  if (view.status === "expired") {
    return (
      <InviteShell
        title="This invite expired."
        body={`${view.inviterName} can send you a new one from their Friends page.`}
      />
    );
  }

  const heading = `${view.inviterName} invited you to Alongside`;
  return (
    <InviteShell title={heading} body={bodyFor(view.viewer, view.inviterName, view.email)}>
      {view.viewer === "signed_out" ? (
        <div className="grid gap-4">
          <SignUpForm
            googleEnabled={isGoogleAuthConfigured()}
            googleError={googleError}
            inviteToken={view.token}
            prefillEmail={view.email}
          />
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href={`/sign-in?invite=${view.token}`} className="font-medium text-foreground">
              Sign in
            </Link>
          </p>
        </div>
      ) : null}
      {view.viewer === "ready" ? <AcceptInviteForm token={view.token} /> : null}
      {view.viewer === "friends" || view.viewer === "self" ? (
        <Button nativeButton={false} render={<Link href="/friends" />} className="h-10 px-4">
          Go to friends
        </Button>
      ) : null}
    </InviteShell>
  );
}

function bodyFor(viewer: "signed_out" | "self" | "friends" | "blocked" | "ready", name: string, email: string | null) {
  if (viewer === "self") return "This is your invite link. Share it from Friends.";
  if (viewer === "friends") return `You and ${name} are already connected.`;
  if (viewer === "blocked") return "You can't connect with this person right now.";
  if (viewer === "ready") return "Accept and you'll be connected. Their plans show up with yours.";
  const sentTo = email ? ` This link was sent to ${email}. You can use that address or another one.` : "";
  return `Create a calendar and you'll be connected with ${name}.${sentTo}`;
}

function InviteShell({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto grid min-h-dvh max-w-5xl items-center gap-10 px-5 py-10 lg:grid-cols-2">
      <div>
        <Link href="/">
          <Wordmark />
        </Link>
        <h1 className="mt-8 font-display text-5xl leading-none">{title}</h1>
        <p className="mt-4 max-w-md text-muted-foreground">{body}</p>
      </div>
      {children ? <div className="rounded-[2rem] border border-border bg-card p-6">{children}</div> : null}
    </div>
  );
}
