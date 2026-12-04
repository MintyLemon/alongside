/**
 * Server-only Google OAuth settings. Do not import this from a client component:
 * the client secret must stay on the server.
 */
export function googleCredentials() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function isGoogleAuthConfigured() {
  return googleCredentials() !== null;
}

/** Friendly copy for Better Auth's `?error=` redirect after a Google callback. */
export function googleSignInMessage(code: string | null | undefined) {
  if (!code) return null;
  switch (code) {
    case "account_not_linked":
    case "unable_to_link_account":
      return "That Google account could not be linked. Sign in with email, then try Google again.";
    case "email_not_verified":
      return "Google did not confirm that email address.";
    case "access_denied":
      return "Google sign-in was cancelled.";
    default:
      return "Google sign-in didn't finish. Try again.";
  }
}
